from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from app.services.remover import remover_service
from PIL import Image
import io

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def root():
    return {"status": "running"}

@app.post("/api/remove-bg")
async def remove_bg(
    file: UploadFile = File(...),
    model_name: str = Form("u2net"),
    alpha_matting: str = Form("false"),
):
    try:
        image_data = await file.read()
        use_alpha = alpha_matting.lower() == "true"
        output = remover_service.remove_background(
            image_data,
            model_name=model_name,
            alpha_matting=use_alpha
        )
        return Response(content=output, media_type="image/png")
    except Exception as e:
        print(f"ERROR in remove_bg: {e}")
        raise

@app.post("/api/replace-bg")
async def replace_bg(
    file: UploadFile = File(...),
    color: str = Form("#ffffff"),
):
    try:
        img = Image.open(io.BytesIO(await file.read())).convert("RGBA")
        background = Image.new("RGBA", img.size, color)
        background.paste(img, mask=img.split()[3])
        buf = io.BytesIO()
        background.save(buf, format="PNG")
        return Response(content=buf.getvalue(), media_type="image/png")
    except Exception as e:
        print(f"ERROR in replace_bg: {e}")
        raise