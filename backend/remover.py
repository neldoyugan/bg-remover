import io
import numpy as np
from PIL import Image
from rembg import remove, new_session
import logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

_cloth_processor = None
_cloth_model = None

def get_cloth_segformer():
    global _cloth_processor, _cloth_model
    if _cloth_processor is None:
        logger.info("Loading Segformer cloth model...")
        from transformers import SegformerImageProcessor, AutoModelForSemanticSegmentation
        import torch
        _cloth_processor = SegformerImageProcessor.from_pretrained("mattmdjaga/segformer_b2_clothes")
        _cloth_model = AutoModelForSemanticSegmentation.from_pretrained("mattmdjaga/segformer_b2_clothes")
        _cloth_model.eval()
        logger.info("Segformer cloth model loaded!")
    return _cloth_processor, _cloth_model

class BackgroundRemoverService:
    def __init__(self):
        self._sessions = {}

    def get_session(self, model_name: str):
        if model_name not in self._sessions:
            logger.info(f"Loading rembg model session: {model_name}...")
            try:
                self._sessions[model_name] = new_session(model_name)
                logger.info(f"Model session {model_name} loaded successfully!")
            except Exception as e:
                logger.error(f"Failed to load model {model_name}: {str(e)}")
                if model_name != "u2net":
                    logger.warning("Falling back to default 'u2net' model.")
                    return self.get_session("u2net")
                raise e
        return self._sessions[model_name]

    def remove_background(
        self,
        image_bytes: bytes,
        model_name: str = "u2net",
        alpha_matting: bool = False
    ) -> bytes:
        img = Image.open(io.BytesIO(image_bytes))

        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGBA")

        # ─── Cloth mode using Segformer ───
        if model_name == "u2net_cloth_seg":
            import torch
            import torch.nn.functional as F

            logger.info("Running Segformer cloth-only segmentation...")
            processor, model = get_cloth_segformer()

            rgb_img = img.convert("RGB")
            inputs = processor(images=rgb_img, return_tensors="pt")

            with torch.no_grad():
                outputs = model(**inputs)

            logits = outputs.logits
            upsampled = F.interpolate(
                logits,
                size=rgb_img.size[::-1],
                mode="bilinear",
                align_corners=False
            )
            pred = upsampled.argmax(dim=1)[0].numpy()

            cloth_labels = [4, 5, 6, 7, 8, 9, 10, 16, 17]
            exclude_labels = [2, 11, 12, 13, 14, 15]

            cloth_mask = np.isin(pred, cloth_labels).astype(np.uint8)
            exclude_mask = np.isin(pred, exclude_labels).astype(np.uint8)
            final_mask = np.where(exclude_mask == 1, 0, cloth_mask).astype(np.uint8) * 255

            original_rgba = img.convert("RGBA")
            r, g, b, _ = original_rgba.split()
            mask_img = Image.fromarray(final_mask)
            cloth_only = Image.merge("RGBA", (r, g, b, mask_img))

            bbox = mask_img.getbbox()
            if bbox:
                cloth_only = cloth_only.crop(bbox)

            output_buffer = io.BytesIO()
            cloth_only.save(output_buffer, format="PNG")
            return output_buffer.getvalue()

        # ─── Normal mode ───
        session = self.get_session(model_name)

        if alpha_matting:
            logger.info(f"Running with alpha matting: {model_name}...")
            result_img = remove(
                img,
                session=session,
                alpha_matting=True,
                alpha_matting_foreground_threshold=240,
                alpha_matting_background_threshold=10,
                alpha_matting_erode_size=10
            )
        else:
            logger.info(f"Running background removal: {model_name}...")
            result_img = remove(img, session=session)

        output_buffer = io.BytesIO()
        result_img.save(output_buffer, format="PNG")
        return output_buffer.getvalue()

# Singleton instance
remover_service = BackgroundRemoverService()