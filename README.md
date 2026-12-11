# 🎬 Phan Đức Phát — Portfolio Website (v2 Architecture)

<div align="center">

**🌐 Live:** [alopdp.com](https://alopdp.com) (alias: [portfolio.alopdp.com](https://portfolio.alopdp.com)) &nbsp;·&nbsp; **📦 Repo:** [github.com/pdp212/pdp212.github.io](https://github.com/pdp212/pdp212.github.io)

*Professional Video Editor & Camera Operator | Motion Designer*

![HTML5](https://img.shields.io/badge/html5-%23E34F26.svg?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/css3-%231572B6.svg?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/javascript-%23323330.svg?style=for-the-badge&logo=javascript&logoColor=%23F7DF1E)

</div>

---

## 📖 Giới thiệu

Đây là mã nguồn trang Portfolio cá nhân chính thức của **Phan Đức Phát**, được thiết kế theo phong cách **Cinematic Brutalism & Editorial** với bảng màu tối cao cấp (#000000, vàng gold #C5A880, monochrome contrast).

Dự án được xây dựng hoàn toàn bằng **Vanilla JavaScript (ES Modules / Functional Architecture), HTML5, và Vanilla CSS**, không dùng framework nặng, đạt điểm tối đa về hiệu năng và trải nghiệm tương tác.

---

## 📂 Kiến trúc thư mục (Target Architecture)

```text
/Users/sss-phat/Developer/github-portfolio/
├── github-pages/               # PROJECT 1: Public Portfolio Git Repo (alopdp.com)
│   ├── .github/workflows/deploy.yml  # CI validate & build _site/ gate
│   ├── wrangler.jsonc                # Cloudflare Workers Static Assets config
│   ├── _headers                      # Cloudflare security & cache headers
│   ├── assets/                 # Media & tĩnh
│   │   ├── images/
│   │   │   ├── profile/
│   │   │   ├── projects/
│   │   │   └── ui/
│   │   ├── videos/
│   │   │   ├── showreel/
│   │   │   ├── projects/
│   │   │   └── previews/
│   │   ├── transitions/        # Local-only optional transition MP4s (gitignored)
│   │   └── icon/
└── video-pipeline/             # PROJECT 2: Standalone local video delivery app (outside Git)
│
├── data/                       # CONTENT LAYER
│   ├── profile.js              # Thông tin cá nhân & showreel
│   ├── work-data.js            # R2 manifest loader
│   ├── work-manifest.json      # Danh sách video production trên R2
│   ├── about.js                # Tiểu sử, kỹ năng & học vấn
│   └── contact.js              # Thông tin liên lạc & mạng xã hội
│
├── src/                        # APPLICATION CORE
│   ├── app.js                  # Entry point (render sequence & page reveal)
│   │
│   ├── pages/                  # 4-PAGE SPA VIEWS
│   │   ├── home.js             # #home view render
│   │   ├── work.js             # #work view render (lazy-rendered cinema reel)
│   │   ├── profile.js          # #profile view render
│   │   └── contact.js          # #contact view render
│   │
│   ├── render/                 # Render components
│   │   ├── hero.js
│   │   └── ai.js
│   │
│   ├── interactions/           # UX & Micro-interactions
│   │   ├── videoTransitions.js # Opt-in video transition adapter
│   │   ├── transitions.js      # CSS shutter & entrance choreography
│   │   ├── navigation.js       # 4-page router, hashchange & mobile menu
│   │   ├── scroll.js           # Skill bar telemetry & viewport observers
│   │   ├── cursor.js           # Ambient cursor glow
│   │   └── animations.js       # Typewriter effect & slogan
│   │
│   └── utils/                  # Reusable utilities
│       ├── dom.js              # DOM selection, HTML escape, URL sanitizer
│       └── accessibility.js    # Focus trap & prefers-reduced-motion
│
├── scripts/                    # AUTOMATION & BUILD TOOLS (excluded from _site/)
│   ├── build-pages.js          # Đóng gói & minify tĩnh vào _site/
│   ├── validate.js             # Bộ kiểm tra tính toàn vẹn (Integrity audit)
│   └── test_transitions.js     # End-to-end automation test cho transitions
│
├── effects/                    # CINEMATIC VISUAL EFFECTS
│   └── effects.js              # Live ICT timecode clock, camera crosshair, jitter hover
│
├── index.html                  # Semantic HTML5 shell + static SEO/OpenGraph
├── style.css                   # Design System & Responsive Styles (Strictly Roboto)
├── robots.txt                  # Crawler directives
├── sitemap.xml                 # Sitemap XML
├── 404.html                    # Brutalist 404 fallback
├── package.json                # Project manifest & NPM scripts
├── .gitignore                  # Isolates video-pipeline/, _site/, secrets, local MP4s
└── README.md
```

---

## 🎬 Hệ thống Video Transition — "Static Hold Handoff" Model (Strategy B)

Trang web sử dụng kiến trúc **Pre-rendered Cinematic Video (MP4 / H.264)** kết hợp cùng **Page Entrance Choreography** theo mô hình **Static Hold Handoff**:
1. **Khái niệm Static Hold Frame**:
   - Phần cuối của mỗi video chuyển cảnh được thiết kế có chủ đích với các khung hình tĩnh (**Static Final Frame**).
   - Khung hình tĩnh này không phải là thời gian chết (dead time), mà được dùng để che giấu khoảnh khắc hoán đổi DOM và cho phép hoạt ảnh entrance của trang đích bắt đầu chạy ngầm bên dưới khung hình tĩnh.
2. **Luồng thực thi**:
   - `TRANG HIỆN TẠI` → Bắt đầu phát video chuyển cảnh (`opacity: 1`, `visibility: visible`)
   - Khi video đạt đến đoạn Static Hold (`video.currentTime >= video.duration - holdDuration`):
     - Kích hoạt trang đích trong DOM
     - `window.scrollTo(0, 0)`
     - Kích hoạt hoạt cảnh entrance của trang đích (`.enter-home`, `.enter-work`, `.enter-profile`, `.enter-contact`)
   - Video tiếp tục giữ khung hình tĩnh với `opacity: 1`
   - Khi video kết thúc (`video.ended`):
     - Ẩn ngay lập tức lớp video overlay (cắt sắc nét, không crossfade, không fade mờ, không tạo khoảng đen trống)
     - Trang đích hiển thị ngay lập tức khi đã chạy được một phần hoạt cảnh entrance.
3. **Cấu hình thời gian (`holdDuration`)**:
   - `intro`: `holdDuration: 0.0`
   - `home-to-work`: `holdDuration: 0.30`
   - `work-to-profile`: `holdDuration: 0.30`
   - `profile-to-contact`: `holdDuration: 0.30`
   - `contact-to-home`: `holdDuration: 0.30`
4. **Transition Lock & Fallback**:
   - `isTransitioning = true` trong suốt thời gian chuyển trang, ngăn chặn double-click / giật layout.
   - Trên production mặc định dùng **CSS Shutter Blade** (`src/interactions/transitions.js`) để không phát sinh request 404 khi các file `.mp4` chuyển cảnh bị gitignore; chế độ video transition có thể bật opt-in qua `window.__ENABLE_VIDEO_TRANSITIONS = true` khi host đủ asset trong `assets/transitions/`.

---

## 🎨 Design System & Constraints

Tuân thủ nghiêm ngặt **Design Rule Book** (`.agents/rules/portfolio-design.md`):

- **Background**: `#000000` hoặc `#050505`
- **Primary Text**: `#FFFFFF`
- **Secondary Text**: `rgba(255, 255, 255, 0.5)`
- **Accent Color**: `#C5A880` (Gold chuẩn điện ảnh)
- **Typography**: **CHỈ SỬ DỤNG ROBOTO** (300, 400, 500, 700, 900). Tuyệt đối không dùng Playfair Display, Inter hay các display font khác.
- **Corners**: `border-radius: 0` (hoặc tối đa `1px`), không card bo tròn kiểu SaaS.
- **Cinematic Interactions**:
  - **Filmstrip**: Bố cục khung hình và nhãn `REC [24FPS] · 4K`.
  - **Ticker**: Dải chạy ngang vô tận (infinite horizontal ticker).
  - **Scanlines**: Hiệu ứng đường quét tinh tế trên khối video/visual.
  - **Image Hover**: Mặc định `grayscale(100%)` → hover chuyển sang `grayscale(0%)`.

---

## 🛠 Lệnh kiểm tra & phát triển

```bash
# Kiểm tra toàn bộ tính toàn vẹn (file paths, design rules, fonts, security):
node scripts/validate.js

# Hoặc dùng npm:
npm run validate

# Chạy server thử nghiệm cục bộ:
npm run start
```
