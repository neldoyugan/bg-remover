from fastapi import APIRouter, UploadFile, File, Form, HTTPException, status
from fastapi.responses import Response, JSONResponse
from app.services.remover import remover_service
from app.config import settings
import logging
import time

logger = logging.getLogger(__name__)

router = APIRouter()

ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}
SUPPORTED_MODELS = {"u2net", "u2netp", "u2net_human", "u2net_cloth"}

MODEL_DESCRIPTIONS = {
    "u2net": {
        "name": "U2Net General",
        "description": "Standard model for general-purpose object segmentation. Best for typical product photos and scenes.",
        "speed": "medium",
    },
    "u2net_human": {
        "name": "U2Net Human",
        "description": "Optimized for portraits and full-body human segmentation. Best for headshots and people.",
        "speed": "medium",
    },
    "u2net_cloth": {
        "name": "U2Net Cloth",
        "description": "Specialized for e-commerce apparel segmentation. Best for clothing and fashion photography.",
        "speed": "medium",
    },
    "u2netp": {
        "name": "U2Netp Lightweight",
        "description": "Compact and ultra-fast model. Slightly lower accuracy but great for quick previews.",
        "speed": "fast",
    },
}


@router.get("/models")
async def list_models():
    """Return available background removal models with descriptions."""
    return JSONResponse(content={
        "models": MODEL_DESCRIPTIONS,
        "default": "u2net",
    })


@router.post("/remove-bg")
async def remove_background(
    file: UploadFile = File(...),
    model_name: str = Form("u2net"),
    alpha_matting: bool = Form(False)
):
    # Validate file type
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid image format '{file.content_type}'. Supported formats: JPEG, PNG, WebP."
        )
    
    # Validate model selection
    if model_name not in SUPPORTED_MODELS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported model '{model_name}'. Supported models: {', '.join(SUPPORTED_MODELS)}."
        )
        
    try:
        # Read uploaded image bytes and validate size
        image_bytes = await file.read()
        
        if len(image_bytes) > settings.MAX_FILE_SIZE:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"Image size exceeds maximum limit of {settings.MAX_FILE_SIZE / (1024*1024)}MB."
            )
        
        start_time = time.time()
            
        # Process image using the background removal service
        processed_bytes = remover_service.remove_background(
            image_bytes=image_bytes,
            model_name=model_name,
            alpha_matting=alpha_matting
        )
        
        processing_time_ms = round((time.time() - start_time) * 1000)
        
        return Response(
            content=processed_bytes,
            media_type="image/png",
            headers={
                "X-Processing-Time-Ms": str(processing_time_ms),
                "X-Model-Used": model_name,
                "X-Original-Size-Bytes": str(len(image_bytes)),
                "X-Output-Size-Bytes": str(len(processed_bytes)),
            }
        )
        
    except HTTPException as he:
        raise he
    except Exception as e:
        logger.error(f"Error during image background removal: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"An unexpected error occurred while processing the image: {str(e)}"
        )


@router.post("/batch-remove-bg")
async def batch_remove_background(
    files: list[UploadFile] = File(...),
    model_name: str = Form("u2net"),
    alpha_matting: bool = Form(False)
):
    """Process multiple images in a single request. Returns a JSON array of results."""
    if model_name not in SUPPORTED_MODELS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported model '{model_name}'."
        )

    if len(files) > 20:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Maximum 20 images per batch request."
        )

    results = []

    for i, file in enumerate(files):
        if file.content_type not in ALLOWED_MIME_TYPES:
            results.append({
                "index": i,
                "filename": file.filename,
                "status": "error",
                "detail": f"Invalid format '{file.content_type}'."
            })
            continue

        try:
            image_bytes = await file.read()

            if len(image_bytes) > settings.MAX_FILE_SIZE:
                results.append({
                    "index": i,
                    "filename": file.filename,
                    "status": "error",
                    "detail": "File too large."
                })
                continue

            start = time.time()
            processed_bytes = remover_service.remove_background(
                image_bytes=image_bytes,
                model_name=model_name,
                alpha_matting=alpha_matting
            )
            elapsed_ms = round((time.time() - start) * 1000)

            import base64
            results.append({
                "index": i,
                "filename": file.filename,
                "status": "success",
                "processing_time_ms": elapsed_ms,
                "output_base64": base64.b64encode(processed_bytes).decode("utf-8"),
            })

        except Exception as e:
            logger.error(f"Batch item {i} ({file.filename}) failed: {str(e)}", exc_info=True)
            results.append({
                "index": i,
                "filename": file.filename,
                "status": "error",
                "detail": str(e),
            })

    return JSONResponse(content={"results": results})
