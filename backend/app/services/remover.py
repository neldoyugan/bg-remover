import io
from PIL import Image
from rembg import remove, new_session
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class BackgroundRemoverService:
    def __init__(self):
        # Cache sessions to avoid loading models repeatedly
        self._sessions = {}

    def get_session(self, model_name: str):
        """Lazy-load and cache the rembg session for the requested model."""
        if model_name not in self._sessions:
            logger.info(f"Loading rembg model session: {model_name}...")
            try:
                # new_session will download the model weights if they are not already cached locally
                self._sessions[model_name] = new_session(model_name)
                logger.info(f"Model session {model_name} loaded successfully!")
            except Exception as e:
                logger.error(f"Failed to load model {model_name}: {str(e)}")
                # If specialized model fails, fallback to general u2net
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
        # Load image from bytes
        img = Image.open(io.BytesIO(image_bytes))
        
        # Ensure image is in RGB or RGBA mode
        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGBA")
        
        # Get preloaded/cached session
        session = self.get_session(model_name)
        
        # Run background removal
        # alpha_matting settings refine edge details (hair, fur)
        if alpha_matting:
            logger.info(f"Running background removal using {model_name} with alpha matting...")
            result_img = remove(
                img, 
                session=session,
                alpha_matting=True,
                alpha_matting_foreground_threshold=240,
                alpha_matting_background_threshold=10,
                alpha_matting_erode_size=10
            )
        else:
            logger.info(f"Running background removal using {model_name}...")
            result_img = remove(img, session=session)
        
        # Save output to transparent PNG
        output_buffer = io.BytesIO()
        result_img.save(output_buffer, format="PNG")
        return output_buffer.getvalue()

# Singleton instance
remover_service = BackgroundRemoverService()
