"""
scripts/generate-sample-video.py
Tao file video bai giang HD 1280x720 H.264 MP4 that (media/sample-lesson.mp4)
chay muot tren trinh duyet Chrome/Edge qua Signed URL + HTTP 206 Range Streaming.
"""
import os
import shutil
import tempfile
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "media", "sample-lesson.mp4"))
W, H = 960, 540
FPS = 10

SLIDES = [
    (
        "EDUPREP VN • BÀI GIẢNG IELTS TRỰC TUYẾN",
        "PHẦN 1: TỔNG QUAN LỘ TRÌNH & CHIẾN LƯỢC ĐẠT BAND",
        [
            "• Nắm vững 4 tiêu chí chấm điểm chính thức của hội đồng IELTS",
            "• Chiến lược phân bổ thời gian tối ưu cho Listening, Reading, Writing & Speaking",
            "• Áp dụng phương pháp học chủ động kết hợp Slide PDF & Bộ từ vựng IPA"
        ],
        "Mục tiêu: Xây dựng nền tảng vững chắc và tránh các bẫy mất điểm phổ biến."
    ),
    (
        "EDUPREP VN • BÀI GIẢNG IELTS TRỰC TUYẾN",
        "PHẦN 2: PHƯƠNG PHÁP PHÂN TÍCH ĐỀ & TỪ KHÓA (KEYWORDS)",
        [
            "• Bước 1: Đọc kỹ yêu cầu giới hạn từ (NO MORE THAN TWO WORDS)",
            "• Bước 2: Gạch chân từ khóa định vị (tên riêng, số liệu, từ nối chuyển hướng)",
            "• Bước 3: Đối chiếu từ đồng nghĩa (Paraphrase) thay vì tìm từ giống hệt"
        ],
        "Ví dụ: 'Urban areas expanded rapidly'  ↔  'Accelerated city growth'"
    ),
    (
        "EDUPREP VN • BÀI GIẢNG IELTS TRỰC TUYẾN",
        "PHẦN 3: THỰC HÀNH CỦNG CỐ & NHẬN CHỨNG CHỈ QR",
        [
            "• Tải Slide tóm tắt PDF bên dưới bài giảng để ôn tập mọi lúc",
            "• Nghe phát âm chuẩn IPA trong tab Bộ từ vựng trọng tâm",
            "• Làm Bài tập luyện thêm chấm điểm tức thì & hoàn thành 100% nhận Chứng chỉ QR"
        ],
        "Chúc bạn học tập hiệu quả và chinh phục mục tiêu IELTS cùng EduPrep VN!"
    ),
]


def load_font(bold=False, size=32):
    candidates = (
        ["C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf"]
        if bold
        else ["C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/arial.ttf"]
    )
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def render_frame(slide_idx, local_t, total_t, duration_s):
    tag, title, bullets, footer_note = SLIDES[slide_idx]

    # Gradient nen xanh dai duong
    y_grad = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    x_grad = np.linspace(0, 1, W, dtype=np.float32)[None, :]
    r = np.clip((4 + 14 * x_grad + 6 * y_grad), 0, 255).astype(np.uint8)
    g = np.clip((38 + 52 * x_grad + 28 * y_grad), 0, 255).astype(np.uint8)
    b = np.clip((92 + 95 * x_grad + 35 * y_grad), 0, 255).astype(np.uint8)
    rgb = np.stack([r, g, b], axis=-1)

    img = Image.fromarray(rgb, mode="RGB")
    draw = ImageDraw.Draw(img)

    f_tag = load_font(True, 17)
    f_title = load_font(True, 28)
    f_bullet = load_font(False, 20)
    f_note = load_font(True, 17)
    f_small = load_font(False, 15)

    # Thanh cam tren cung
    draw.rectangle([0, 0, W, 9], fill=(249, 115, 22))

    # Huy hieu EduPrep VN
    draw.rounded_rectangle([44, 34, 440, 72], radius=18, fill=(234, 88, 12))
    draw.text((62, 42), tag, font=f_tag, fill=(255, 255, 255))

    # So trang slide goc phai
    draw.rounded_rectangle([W - 170, 34, W - 44, 72], radius=18, fill=(15, 23, 42))
    draw.text((W - 150, 42), f"Slide {slide_idx + 1} / {len(SLIDES)}", font=f_tag, fill=(253, 186, 116))

    # Khung noi dung chinh
    draw.rounded_rectangle([44, 94, W - 44, 444], radius=18, fill=(255, 255, 255))

    # Tieu de bai giang
    draw.text((74, 120), title, font=f_title, fill=(5, 44, 101))
    draw.rectangle([74, 166, 260, 171], fill=(249, 115, 22))

    # Cac gach dau dong hien dan theo thoi gian
    y_pos = 196
    for idx, line in enumerate(bullets):
        if local_t >= idx * 0.35:
            draw.text((78, y_pos), line, font=f_bullet, fill=(30, 41, 59))
        y_pos += 50

    # Hop ghi chu cam kem phia duoi khung trang
    draw.rounded_rectangle([74, 358, W - 74, 416], radius=12, fill=(255, 247, 237), outline=(253, 186, 116), width=2)
    draw.text((92, 376), footer_note, font=f_note, fill=(194, 65, 12))

    # Thanh tien trinh video phia duoi
    progress = min(1.0, max(0.0, total_t / duration_s))
    bar_x0, bar_x1, bar_y = 44, W - 44, 476
    draw.rounded_rectangle([bar_x0, bar_y, bar_x1, bar_y + 11], radius=5, fill=(30, 58, 138))
    fill_x = int(bar_x0 + (bar_x1 - bar_x0) * progress)
    if fill_x > bar_x0 + 6:
        draw.rounded_rectangle([bar_x0, bar_y, fill_x, bar_y + 11], radius=5, fill=(249, 115, 22))

    mm = int(total_t) // 60
    ss = int(total_t) % 60
    tot_mm = int(duration_s) // 60
    tot_ss = int(duration_s) % 60
    draw.text((44, 498), "HD Video • Bản quyền EduPrep VN (Signed URL Protected)", font=f_small, fill=(203, 213, 225))
    draw.text((W - 140, 498), f"{mm:02d}:{ss:02d} / {tot_mm:02d}:{tot_ss:02d}", font=f_small, fill=(255, 255, 255))

    return cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)


def main():
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    seconds_per_slide = 3
    total_duration = len(SLIDES) * seconds_per_slide
    total_frames = total_duration * FPS

    tmp_mp4 = os.path.join(tempfile.gettempdir(), "eduprep_sample_lesson.mp4")
    if os.path.exists(tmp_mp4):
        os.remove(tmp_mp4)

    writer = None
    used_codec = None
    attempts = [
        (cv2.CAP_MSMF, "H264"),
        (cv2.CAP_MSMF, "avc1"),
        (cv2.CAP_ANY, "avc1"),
        (cv2.CAP_ANY, "H264"),
        (cv2.CAP_ANY, "mp4v"),
    ]
    for api, codec in attempts:
        fourcc = cv2.VideoWriter_fourcc(*codec)
        w = cv2.VideoWriter(tmp_mp4, api, fourcc, FPS, (W, H))
        if w.isOpened():
            writer = w
            used_codec = f"{api}:{codec}"
            break
        w.release()

    if writer is None:
        raise RuntimeError("Khong the khoi tao VideoWriter de tao MP4.")

    try:
        for f in range(total_frames):
            t = f / FPS
            slide_idx = min(len(SLIDES) - 1, int(t // seconds_per_slide))
            local_t = t - slide_idx * seconds_per_slide
            frame = render_frame(slide_idx, local_t, t, total_duration)
            writer.write(frame)
    finally:
        writer.release()

    shutil.move(tmp_mp4, OUT_PATH)
    size = os.path.getsize(OUT_PATH)
    with open(OUT_PATH, "rb") as fp:
        head = fp.read(8192)
    has_avc = (b"avc1" in head) or (b"avcC" in head)
    print(f"VIDEO_OK path={OUT_PATH} codec={used_codec} size={size} has_h264={has_avc}")


if __name__ == "__main__":
    main()
