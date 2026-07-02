from rembg import remove, new_session

session = new_session("u2net")  # ← change model here

with open("input.png", "rb") as i:
    with open("output.png", "wb") as o:
        output = remove(
            i.read(),
            session=session,
            alpha_matting=True,
            alpha_matting_foreground_threshold=240,
            alpha_matting_background_threshold=10,
            alpha_matting_erode_size=10
        )
        o.write(output)