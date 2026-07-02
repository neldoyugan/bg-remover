import os
import urllib.request
import io
from PIL import Image
from rembg import remove, new_session

# Configuration
public_dir = r"c:\BG Remover\frontend\public"
temp_dir = r"c:\BG Remover\backend"

CATEGORIES = {
    "products": {
        "url": "https://images.unsplash.com/photo-1542291026-7eec264c27ff?q=80&w=800&auto=format&fit=crop", # Red sneaker
        "model": "u2net"
    },
    "people": {
        "url": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=800&auto=format&fit=crop", # Fashion model portrait
        "model": "u2net_human_seg"
    },
    "animals": {
        "url": "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?q=80&w=800&auto=format&fit=crop", # Fluffy kitten
        "model": "u2net"
    },
    "cars": {
        "url": "https://images.unsplash.com/photo-1503376780353-7e6692767b70?q=80&w=800&auto=format&fit=crop", # Sleek car
        "model": "u2net"
    },
    "graphics": {
        "url": "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=800&auto=format&fit=crop", # Glowing 3D abstract object
        "model": "u2net"
    }
}

headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/58.0.3029.110 Safari/537.3'
}

def process_category(name, config):
    print(f"\n--- Processing {name} ---")
    before_path = os.path.join(public_dir, f"{name}_before.png")
    after_path = os.path.join(public_dir, f"{name}_after.png")
    
    # Download image
    print(f"Downloading Unsplash image for {name}...")
    req = urllib.request.Request(config["url"], headers=headers)
    try:
        with urllib.request.urlopen(req) as response:
            image_bytes = response.read()
    except Exception as e:
        print(f"Error downloading {name}: {e}")
        return False
        
    # Save original before image as PNG
    try:
        img = Image.open(io.BytesIO(image_bytes))
        img.save(before_path, "PNG")
        print(f"Saved original to {before_path}")
    except Exception as e:
        print(f"Error saving original {name}: {e}")
        return False
    
    # Run rembg
    print(f"Running rembg background removal using model {config['model']}...")
    try:
        session = new_session(config["model"])
        output_bytes = remove(
            image_bytes,
            session=session,
            alpha_matting=True,
            alpha_matting_foreground_threshold=240,
            alpha_matting_background_threshold=10,
            alpha_matting_erode_size=10
        )
        
        # Save processed after image
        processed_img = Image.open(io.BytesIO(output_bytes))
        processed_img.save(after_path, "PNG")
        print(f"Saved processed to {after_path}")
    except Exception as e:
        print(f"Error processing background removal for {name}: {e}")
        return False
    return True

for cat, config in CATEGORIES.items():
    success = process_category(cat, config)
    if not success:
        print(f"Failed to process category: {cat}")

print("\nBatch processing complete!")
