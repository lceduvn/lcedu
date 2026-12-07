import os
import docx
from docx.shared import Inches, Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn


def set_cell_background(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)


def set_cell_margins(cell, top=100, bottom=100, left=140, right=140):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement('w:tcMar')
    for m, val in [('top', top), ('bottom', bottom), ('left', left), ('right', right)]:
        node = OxmlElement(f'w:{m}')
        node.set(qn('w:w'), str(val))
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)


def add_heading_styled(doc, text, level=1):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(14 if level == 1 else 10)
    p.paragraph_format.space_after = Pt(6 if level == 1 else 4)
    p.paragraph_format.keep_with_next = True
    run = p.add_run(text)
    run.font.name = 'Times New Roman'
    run.bold = True
    if level == 1:
        run.font.size = Pt(15)
        run.font.color.rgb = RGBColor(0x1E, 0x3A, 0x8A)  # Deep blue
    elif level == 2:
        run.font.size = Pt(13.5)
        run.font.color.rgb = RGBColor(0x1D, 0x4E, 0xD8)
    else:
        run.font.size = Pt(12.5)
        run.font.color.rgb = RGBColor(0x0F, 0x17, 0x2A)
    return p


def add_body_p(doc, text='', bold_prefix=None, italic_note=False, space_after=4, indent=0):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.15
    if indent:
        p.paragraph_format.left_indent = Cm(indent)
    if bold_prefix:
        r_pre = p.add_run(bold_prefix)
        r_pre.font.name = 'Times New Roman'
        r_pre.font.size = Pt(12)
        r_pre.bold = True
        r_pre.font.color.rgb = RGBColor(0x0F, 0x17, 0x2A)
    if text:
        r = p.add_run(text)
        r.font.name = 'Times New Roman'
        r.font.size = Pt(12)
        if italic_note:
            r.italic = True
            r.font.color.rgb = RGBColor(0x47, 0x55, 0x69)
    return p


def add_bullet(doc, bold_prefix, text):
    p = doc.add_paragraph(style='List Bullet')
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.line_spacing = 1.15
    if bold_prefix:
        r_pre = p.add_run(bold_prefix)
        r_pre.font.name = 'Times New Roman'
        r_pre.font.size = Pt(12)
        r_pre.bold = True
    r = p.add_run(text)
    r.font.name = 'Times New Roman'
    r.font.size = Pt(12)
    return p


def build_doc():
    doc = docx.Document()

    # Page setup A4
    for section in doc.sections:
        section.page_width = Cm(21.0)
        section.page_height = Cm(29.7)
        section.top_margin = Cm(2.0)
        section.bottom_margin = Cm(2.0)
        section.left_margin = Cm(2.5)
        section.right_margin = Cm(2.0)

    # Default style
    style = doc.styles['Normal']
    style.font.name = 'Times New Roman'
    style.font.size = Pt(12)

    # Title Banner
    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_after = Pt(4)
    r_t = p_title.add_run('KỊCH BẢN THUYẾT TRÌNH & CẨM NANG PHẢN BIỆN GIÁM KHẢO')
    r_t.font.name = 'Times New Roman'
    r_t.font.size = Pt(16)
    r_t.bold = True
    r_t.font.color.rgb = RGBColor(0x1E, 0x3A, 0x8A)

    p_sub = doc.add_paragraph()
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_sub.paragraph_format.space_after = Pt(12)
    r_s = p_sub.add_run(
        'Đề tài KHKT: Khai thác mô phỏng số trên hệ thống LCEdu nhằm phát triển năng lực '
        'giải bài tập Dao động cơ học cho học sinh lớp 11A4 Trường THPT Lộc An'
    )
    r_s.font.name = 'Times New Roman'
    r_s.font.size = Pt(12.5)
    r_s.italic = True
    r_s.font.color.rgb = RGBColor(0x33, 0x41, 0x55)

    # ==========================================
    # PHẦN 1
    # ==========================================
    add_heading_styled(doc, 'PHẦN 1: KỊCH BẢN THUYẾT TRÌNH CHI TIẾT (CHIA VAI 2 NGƯỜI)', level=1)
    add_bullet(doc, 'Thời lượng dự kiến: ', '~8 phút 30 giây (phù hợp khung 7–10 phút thi KHKT cấp Tỉnh/Quốc gia).')
    add_bullet(doc, 'Người A (Châu Nhật Đăng): ', 'Phụ trách Kiến trúc Hệ thống, Thuật toán Mô phỏng, AI & Hệ thống Đo lường Thực nghiệm (Core Tech & Architecture).')
    add_bullet(doc, 'Người B (Lương Trung Nguyên): ', 'Phụ trách Sản phẩm, Trải nghiệm Người dùng, Demo Chức năng & Quy trình Sư phạm 4 bước (Product, UX & Pedagogy).')

    add_heading_styled(doc, '1. MỞ ĐẦU (0:00 – 1:15)', level=2)
    add_body_p(doc, '[Hành động trên màn hình: Chiếu slide tiêu đề đề tài và biểu đồ khảo sát thực trạng N = 66 học sinh khối 11]', italic_note=True)
    add_body_p(doc, 'Kính thưa Quý thầy cô trong Hội đồng Giám khảo! Chúng em là Lương Trung Nguyên và Châu Nhật Đăng, học sinh lớp 11A4, Trường THPT Lộc An. Hôm nay, chúng em xin trình bày đề tài: "Khai thác mô phỏng số trên hệ thống LCEdu nhằm phát triển năng lực giải bài tập Dao động cơ học cho học sinh lớp 11A4 Trường THPT Lộc An".', bold_prefix='[Cả hai cùng nói]: ')
    add_body_p(doc, 'Thưa Hội đồng, trong Chương trình GDPT 2018 môn Vật lí 11, chuyên đề Dao động cơ học là nền tảng nhưng rất trừu tượng. Qua khảo sát 66 học sinh khối 11 tại trường chúng em: 57,6% các bạn bị "ngợp" trước lượng công thức; 41,5% thường xuyên nhầm dấu (+)/(-) của li độ, vận tốc, gia tốc; 38,5% lúng túng khi đọc đồ thị dao động; và 55,4% mong muốn có thí nghiệm mô phỏng ảo trực quan kèm hướng dẫn giải mã đồ thị.', bold_prefix='[Người B]: ')
    add_body_p(doc, 'Các công cụ quốc tế như PhET hay GeoGebra tuy tốt nhưng dùng tiếng Anh, chưa đồng bộ hai chiều với hệ công thức SGK Việt Nam và tách rời hoàn toàn khỏi bài giảng – kiểm tra. Vì vậy, chúng em đã tự thiết kế và lập trình nền tảng web LC Edu tích hợp Phòng thí nghiệm ảo 3D/2D vào hệ sinh thái học tập khép kín.', bold_prefix='[Người A]: ')

    add_heading_styled(doc, '2. KIẾN TRÚC KỸ THUẬT & CÔNG NGHỆ LÕI — NGƯỜI A (1:15 – 3:45)', level=2)
    add_body_p(doc, '[Hành động trên màn hình: Mở sơ đồ kiến trúc hệ thống -> Chuyển sang tab trình duyệt đang mở https://lceduvn.web.app/physics-lab/]', italic_note=True)
    add_body_p(doc, 'Về mặt kỹ thuật, LC Edu được xây dựng theo kiến trúc Unified SPA (Single Page Application) chạy trực tiếp trên trình duyệt mà không cần cài đặt:', bold_prefix='[Người A]: ')
    add_bullet(doc, 'Frontend: ', 'Dùng React 19, TypeScript, Tailwind CSS v4 kết hợp Three.js cho không gian 3D và HiDPI Canvas cho đồ thị 2D, duy trì mượt mà 60 khung hình/giây.')
    add_bullet(doc, 'Backend & Lưu trữ: ', 'Sử dụng hệ sinh thái Firebase (Authentication, Firestore đồng bộ thời gian thực, Hosting) kết hợp một lõi xử lý nghiệp vụ viết bằng Rust (lcedu-status-engine) để kiểm soát trạng thái và chuẩn hóa dữ liệu an toàn.')
    add_body_p(doc, 'Điểm khó nhất khi lập trình mô phỏng Vật lí là chống sai số tích lũy năng lượng. Nếu dùng thuật toán Euler thông thường, sau vài chu kỳ con lắc sẽ tự tăng hoặc giảm biên độ ảo. Chúng em sử dụng thuật toán tích phân Velocity-Verlet trong oscillationMath.ts giúp bảo toàn cơ năng tuyệt đối W = Wđ + Wt = const khi không ma sát. Đồng thời, chúng em phát triển cơ chế điều chỉnh thông số hai chiều trong useOscillationEngine.ts: học sinh không chỉ kéo thanh trượt thông số (m, k, l, A, φ), mà còn có thể nhập trực tiếp vận tốc v, li độ x hoặc cơ năng W ngay trên thẻ công thức — hệ thống sẽ tự giải ngược theo hệ thức độc lập thời gian A² = x² + (v/ω)² để cập nhật tức thì vật thật, vòng tròn pha và đồ thị.', bold_prefix='[Người A]: ')
    add_body_p(doc, '[Hành động trên màn hình: Bấm sang Tab "Công thức", chỉnh trực tiếp một đại lượng để chứng minh đồ thị và vật 3D nhảy đồng bộ; sau đó mở nhanh cửa sổ LCAI trên Navbar]', italic_note=True)
    add_body_p(doc, 'Bên cạnh mô phỏng, chúng em tích hợp Trợ lý LCAI (kết nối Google Gemini API qua lcaiApiService.ts) và bộ KaTeX (LatexRenderer.tsx) để hiển thị công thức chuẩn xác, hỗ trợ thẩm định đề thi chuẩn GDPT 2018 theo cấu trúc 3 phần. Toàn bộ thao tác học tập của học sinh được ghi nhận qua phân hệ Analytics & Telemetry (AnalyticsTracker đồng bộ lên Firestore stem_analytics_records, kết hợp PostHog, Mixpanel và Microsoft Clarity) nhằm phục vụ đánh giá thực nghiệm một cách khách quan.', bold_prefix='[Người A]: ')

    add_heading_styled(doc, '3. SẢN PHẨM & QUY TRÌNH SƯ PHẠM 4 BƯỚC — NGƯỜI B (3:45 – 7:00)', level=2)
    add_body_p(doc, 'Để biến công nghệ thành hiệu quả học tập thực sự trên lớp, nhóm chúng em đã chuẩn hóa Quy trình khai thác 4 bước gắn liền với 4 phân hệ của LC Edu:', bold_prefix='[Người B]: ')
    add_body_p(doc, '[Hành động trên màn hình: Chuyển qua lại 3 tab Lò xo ngang -> Lò xo đứng -> Con lắc đơn; bật vector v và F kéo về; dùng chuột kéo thẳng vật nặng rồi thả]', italic_note=True)
    add_body_p(doc, 'Học sinh chọn 1 trong 3 hệ dao động: Lò xo ngang, Lò xo đứng (thấy rõ độ dãn tĩnh Δl₀) hoặc Con lắc đơn (giới hạn góc bé α₀ ≤ 10°). Các em tự tay kéo – thả vật nặng trên không gian 3D, bật vector vận tốc v, lực kéo về Fkv và quan sát giao diện 3 trong 1: vật chuyển động – vòng tròn lượng giác – đồ thị 5 chế độ (x, v, a, Wđ, Wt) chạy đồng bộ theo thời gian thực.', bold_prefix='Bước 1 — Xem thí nghiệm (Phòng Thí nghiệm Vật lí 3D): ')
    add_body_p(doc, '[Hành động trên màn hình: Bấm menu "Tài liệu" -> Mở bài "LT_CHỦ ĐỀ 1 - DAO ĐỘNG ĐIỀU HÒA" -> Cuộn xuống mục "Bài Tập Củng Cố Kiến Thức"]', italic_note=True)
    add_body_p(doc, 'Sau khi quan sát hiện tượng, học sinh vào Kho Tài liệu xem bài giảng số chuẩn bố cục A4 (PDF HiDPI hoặc nội dung soạn thảo LaTeX). Ngay dưới mỗi bài học có sẵn mục Bài Tập Củng Cố Kiến Thức liên kết thẳng sang đề luyện tập, giúp các em không bị đứt mạch tư duy.', bold_prefix='Bước 2 — Đọc lí thuyết (Kho Tài liệu học tập): ')
    add_body_p(doc, '[Hành động trên màn hình: Mở nhanh giao diện Quiz LC nhập mã PIN 6 số và chiếu ảnh/màn hình Ma trận lớp]', italic_note=True)
    add_body_p(doc, 'Trên lớp, giáo viên mở phòng đấu trí Quiz LC, học sinh dùng điện thoại nhập mã PIN 6 số hoặc quét QR để thi đấu trực tiếp. Bảng xếp hạng và Ma trận lớp cập nhật theo thời gian thực trên tivi giúp giáo viên phát hiện ngay câu hỏi nào cả lớp hay sai để dừng lại dùng mô phỏng giải thích tại chỗ.', bold_prefix='Bước 3 — Làm Quiz trên lớp (Đấu trí Quiz LC): ')
    add_body_p(doc, '[Hành động trên màn hình: Mở "Kiểm tra" -> Vào 1 đề có PDF + Phiếu trả lời; lướt qua "Lớp học" và "Status LC"]', italic_note=True)
    add_body_p(doc, 'Về nhà, học sinh vào Lớp học để làm đề kiểm tra được giao theo đúng ma trận 3 phần chuẩn GDPT 2018 (4 lựa chọn, Đúng/Sai đa ý, Trả lời ngắn) hoặc đề PDF kèm Phiếu trả lời tự động lưu tiến độ. Nếu có thắc mắc, các em đăng câu hỏi kèm công thức LaTeX hoặc tag @LCAI ngay trên mạng xã hội học tập Status LC để thầy cô và bạn bè hỗ trợ.', bold_prefix='Bước 4 — Làm bài ôn và kiểm tra ở nhà (Cổng Khảo thí & Lớp học + Status LC): ')

    add_heading_styled(doc, '4. KẾT QUẢ THỰC NGHIỆM & KẾT LUẬN (7:00 – 8:30)', level=2)
    add_body_p(doc, '[Hành động trên màn hình: Chiếu bảng thống kê Pre-test / Post-test (N = 35) và biểu đồ mức độ hứng thú]', italic_note=True)
    add_body_p(doc, 'Chúng em đã triển khai thực nghiệm sư phạm theo mô hình kiểm tra trước – sau (Pre-test – Post-test) trên 35 học sinh lớp 11A4 Trường THPT Lộc An trong giai đoạn 09–11/2026: Điểm trung bình tăng từ 6,83 lên 7,33 (mức tăng ghép cặp +0,51 điểm; kiểm định t-Student ghép cặp t = 2,32 với df = 34, p < 0,05; độ lớn hiệu ứng Cohen\'s d = 0,39). Tỉ lệ học sinh Giỏi (8,0–10) tăng mạnh từ 31,4% lên 51,4% (+20 điểm phần trăm); tỉ lệ Yếu/Kém giảm từ 17,1% xuống 11,4%, với 22/35 em (62,9%) cải thiện điểm số.', bold_prefix='[Người B]: ')
    add_body_p(doc, 'Về thái độ học tập qua khảo sát ẩn danh 35 học sinh sau thực nghiệm: 94,2% học sinh hứng thú và say mê (trong đó 77,1% rất hứng thú, 17,1% hứng thú), 0% học sinh thấy không hứng thú hay phức tạp. Đặc biệt, 92,8% học sinh khẳng định đã hiểu rõ bản chất vì sao động năng và thế năng biến thiên với chu kỳ T/2 và không còn sợ các bài toán đọc đồ thị.', bold_prefix='[Người A]: ')
    add_body_p(doc, 'Với nền tảng công nghệ thuần Việt, chạy mượt đa thiết bị và quy trình sư phạm rõ ràng, chúng em tin rằng LC Edu hoàn toàn có thể nhân rộng sang các chuyên đề Vật lí khác như Sóng cơ, Điện xoay chiều và triển khai rộng rãi tại các trường THPT. Chúng em xin trân trọng cảm ơn Quý thầy cô trong Hội đồng Giám khảo đã lắng nghe và rất mong nhận được những ý kiến đóng góp quý báu!', bold_prefix='[Cả hai cùng nói]: ')

    # ==========================================
    # PHẦN 2: BẢNG TRA CỨU
    # ==========================================
    doc.add_page_break()
    add_heading_styled(doc, 'PHẦN 2: BẢNG TRA CỨU MÃ NGUỒN & KỸ THUẬT TRỌNG TÂM (DÀNH CHO VẤN ĐÁP CODE)', level=1)

    headers = [
        '1. Chức năng / Cơ chế',
        '2. Tên kỹ thuật / Công nghệ chuẩn',
        '3. Tên gọi / Định danh trong dự án',
        '4. Cách hoạt động ngắn gọn & dễ hiểu',
        '5. Điểm ăn tiền / Lý do chọn giải pháp'
    ]
    rows_data = [
        [
            'Mô phỏng Vật lí thời gian thực (Solver)',
            'Thuật toán tích phân số Velocity-Verlet + requestAnimationFrame (60 FPS)',
            'stepOscillation, computeInstantaneousState, useOscillationEngine (src/components/PhysicsLab/engine/oscillationMath.ts, useOscillationEngine.ts)',
            'Mỗi khung hình (~16ms), hook tính Δt (giới hạn ≤ 0,04s tránh nhảy cóc khi đổi tab), gọi stepOscillation cập nhật vận tốc nửa bước, vị trí mới rồi gia tốc mới để giữ nguyên cơ năng.',
            'Khác với Euler (gây trôi năng lượng), Velocity-Verlet bảo toàn cơ năng W = const khi tắt ma sát và tính toán rất nhẹ trên CPU trình duyệt.'
        ],
        [
            'Điều chỉnh thông số 2 chiều từ công thức',
            'Bidirectional Data Binding & Inverse Physics Solver',
            'setAmplitude, setVelocityInstant, setDisplacementInstant, setOmegaDirect (useOscillationEngine.ts, ControlSidebar.tsx)',
            'Khi học sinh sửa trực tiếp v, x, A hoặc ω ở tab Công thức, hàm tự giải ngược theo A² = x² + (v/ω)² để cập nhật lại simState, vòng tròn pha và vật 3D tức thì.',
            'Giải quyết điểm yếu 1 chiều của PhET/GeoGebra; giúp học sinh thấy mối liên hệ nhân–quả trực tiếp giữa đại số và chuyển động.'
        ],
        [
            'Render 3D & Đồ thị 2D sắc nét',
            'WebGL (Three.js) + HTML5 HiDPI Canvas (devicePixelRatio)',
            'PhysicsLab3DCanvas (scene3d/PhysicsLab3DCanvas.tsx), updateHelixSpringMesh (springGeometry.ts), TelemetryPanel (components/TelemetryPanel.tsx)',
            'Three.js dựng cảnh 3D (lò xo xoắn ốc biến dạng động, vector 3D, OrbitControls xoay/kéo-thả). Vòng tròn pha và đồ thị 5 chế độ (x, v, a, Wđ, Wt) vẽ trên Canvas nhân dpr và đọc simRef tránh re-render React thừa.',
            'Không cần cài plugin/Unity; tách vòng lặp vẽ khỏi React state giúp đạt 60 FPS ổn định trên cả điện thoại cấu hình trung bình.'
        ],
        [
            'Soạn thảo & Hiển thị công thức Toán–Lí',
            'WYSIWYG TipTap (ProseMirror) + KaTeX + ImgBB CDN',
            'LCRichEditor (src/components/LCRichEditor.tsx), LatexRenderer (src/admin/edu/components/LatexRenderer.tsx)',
            'LCRichEditor cho phép gõ Markdown/LaTeX ($...$, $$...$$), nén ảnh sang WebP upload ImgBB và tag @lcid. LatexRenderer bóc tách bảng Markdown và render công thức qua katex.',
            'KaTeX render nhanh hơn MathJax nhiều lần (không bị giật layout), đồng nhất một bộ nhập liệu duy nhất toàn hệ thống.'
        ],
        [
            'Tích hợp AI (LCAI & Thẩm định đề GDPT 2018)',
            'REST API (Google Gemini) + RAG nội bộ (knowledgeEngine) + JSON Sanitizer',
            'executeLCAIApiCall, callLCAIDirect (src/services/lcaiApiService.ts), cleanJsonString (src/admin/edu/services/aiService.ts), ExamAuditSection.tsx',
            'Tự động dò danh sách model Gemini khả dụng (discoverLCAIModels), gắn LCAI_GLOBAL_PERSONA + ngữ cảnh bài học/đề thi, gọi generateContent, sau đó làm sạch JSON trả về để chấm điểm chuẩn GDPT 2018 (3 phần).',
            'Tự động fallback qua nhiều model (gemini-3.5-flash, 3.6-flash...), giảm lỗi sập API và chuẩn hóa đúng ma trận 3 phần của Bộ GD&ĐT.'
        ],
        [
            'Đấu trí Quiz LC thời gian thực',
            'BaaS Cloud Firestore Realtime Listener (onSnapshot) + Anonymous Auth fallback',
            'quizRealtimeService.ts, TeacherQuizApp.tsx, StudentQuizApp.tsx (src/admin/edu/components/quiz/)',
            'Giáo viên tạo phòng sinh mã PIN 6 số lưu trên collection quiz_rooms/{pin}. Học sinh tham gia và chọn đáp án, mọi biến động điểm số và trạng thái câu hỏi đồng bộ tức thì lên màn hình TV (Ma trận lớp).',
            'Không cần tự vận hành server WebSocket riêng, chi phí bằng 0 ở quy mô lớp học/trường học mà vẫn đồng bộ dưới 1 giây.'
        ],
        [
            'Khảo thí & Giám sát thi (Proctoring)',
            'On-device Vision/Audio Detection + Watermark + Fullscreen/Tab API',
            'SilentProctoring.tsx, faceTrackerService.ts, onDeviceProctoringModels.ts, proctoringWatermark.ts, proctoringMediaStore.ts',
            'Theo dõi sự kiện thoát toàn màn hình (fullscreenchange), chuyển tab, dùng mô hình trên thiết bị kiểm tra khuôn mặt/âm thanh, đóng dấu evidenceId lên ảnh và đẩy log về edu_exam_sessions/{id}/logs.',
            'Xử lý nhận diện ngay trên trình duyệt học sinh nên không tốn chi phí server GPU, bảo vệ riêng tư dữ liệu video gốc.'
        ],
        [
            'Xác thực & Lưu trữ dữ liệu người dùng',
            'Custom LCID Auth + Sequential CodeID Mapping + RBAC',
            'lceduAuthService.ts, canonical-auth.js, nd-accounts.js, firestore.rules',
            'Đăng nhập chính bằng LCID, ánh xạ qua lcids → code_ids → hồ sơ users/{codeId} (dạng 0000, 0001...), hỗ trợ chuyển nhanh tối đa 10 tài khoản trên 1 trình duyệt.',
            'Tách biệt định danh hiển thị (lcid) với khóa lưu trữ (codeId), giúp đổi tên đăng nhập không làm gãy dữ liệu học tập.'
        ],
        [
            'Lõi xử lý nghiệp vụ an toàn bộ nhớ',
            'Rust Core Engine (State Machine & Payload Sanitization)',
            'lcedu-status-engine (crates/lcedu-status-engine/src/lib.rs), statusEngineBridge.ts',
            'Kiểm tra quyền tác giả (AuthIdentity::is_owner_of), quyền riêng tư phản hồi (ReplyPrivacy) và làm sạch dữ liệu đầu vào trước khi ghi xuống Firestore status_posts.',
            'Tránh trùng lặp logic nghiệp vụ ở tầng React UI và đảm bảo tính nhất quán, chặt chẽ về kiểu dữ liệu.'
        ],
        [
            'Thu thập dữ liệu hành vi & Thực nghiệm STEM',
            'Multi-provider Telemetry + Visibility-aware Active Timer + Cloud Batch Sync',
            'AnalyticsTracker (src/analytics/tracker.ts), providers.ts, cloudSync.ts, StemReportPanel.tsx',
            'Tự động trừ thời gian tab ẩn (visibilitychange), phát hiện rage click, gửi dữ liệu song song lên PostHog, Mixpanel, Clarity và gom batch lưu vào Firestore stem_analytics_records (xuất được CSV/JSON).',
            'Đo chính xác thời gian học thực chất (active duration) thay vì thời gian mở tab thụ động, phục vụ số liệu thực nghiệm tin cậy.'
        ]
    ]

    table = doc.add_table(rows=1, cols=5)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = 'Table Grid'
    col_widths = [Cm(2.6), Cm(2.9), Cm(3.6), Cm(4.2), Cm(3.2)]

    hdr_cells = table.rows[0].cells
    for i, h_text in enumerate(headers):
        hdr_cells[i].width = col_widths[i]
        set_cell_background(hdr_cells[i], '1E3A8A')
        set_cell_margins(hdr_cells[i], top=100, bottom=100, left=100, right=100)
        p = hdr_cells[i].paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(h_text)
        r.font.name = 'Times New Roman'
        r.font.size = Pt(10.5)
        r.bold = True
        r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)

    for r_idx, row_vals in enumerate(rows_data):
        row_cells = table.add_row().cells
        bg = 'F8FAFC' if r_idx % 2 == 1 else 'FFFFFF'
        for c_idx, val in enumerate(row_vals):
            row_cells[c_idx].width = col_widths[c_idx]
            set_cell_background(row_cells[c_idx], bg)
            set_cell_margins(row_cells[c_idx], top=80, bottom=80, left=100, right=100)
            p = row_cells[c_idx].paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.1
            r = p.add_run(val)
            r.font.name = 'Times New Roman'
            r.font.size = Pt(10)
            if c_idx == 0:
                r.bold = True

    # ==========================================
    # PHẦN 3: LỖ HỔNG & HẠN CHẾ
    # ==========================================
    doc.add_page_break()
    add_heading_styled(doc, 'PHẦN 3: PHÂN TÍCH LỖ HỔNG & HẠN CHẾ CỦA HỆ THỐNG (GÓC NHÌN PHẢN BIỆN)', level=1)

    flaws = [
        (
            '1. Quy tắc bảo mật Firestore & Realtime Database còn quá mở',
            'Trong firestore.rules, nhiều collection như quizzes/{quizId}, lc_quizzes/{quizId}, quiz_rooms/{pin}, learn_lessons/{lessonId}, config/{configId}, system_config/{configId} đang đặt allow read, write: if true;. Các collection edu_classes, edu_submissions, edu_exam_progress, edu_exam_sessions dùng isSignedIn() || true. Trong database.rules.json, node config và system_config cũng để ".read": true, ".write": true.',
            'Thưa thầy/cô, trong giai đoạn thử nghiệm nhanh (MVP) tại lớp 11A4, nhóm em tạm nới lỏng một số rule để học sinh vào làm Quiz nhanh bằng mã PIN 6 số mà không cần tạo tài khoản phức tạp. Tuy nhiên, nhóm đã bắt đầu áp dụng mô hình Zero-Trust chuẩn ở phân hệ status_posts và users/{codeId}. Trong bản cập nhật tiếp theo, chúng em sẽ siết toàn bộ rule còn lại theo isCallerTeacherOrAdmin(), bắt buộc signInAnonymously() cho thí sinh Quiz và chỉ cho phép Admin ghi cấu hình.'
        ),
        (
            '2. Gọi API Gemini trực tiếp từ trình duyệt Client (Nguy cơ lộ API Key & thiếu Rate-Limit)',
            'Trong src/services/lcaiApiService.ts, hàm callLCAIDirect gửi request thẳng từ trình duyệt tới generativelanguage.googleapis.com với tham số ?key=${apiKey}, có thể bị lộ qua tab Network trong DevTools.',
            'Đây là đánh đổi có chủ đích ở phiên bản học sinh tự nghiên cứu để tận dụng gói Hosting tĩnh miễn phí (Spark Plan) của Firebase mà không phát sinh chi phí thuê server proxy. Hướng khắc phục triệt để ở phiên bản thương mại là đưa toàn bộ callLCAIDirect lên Firebase Cloud Functions (đã có thư mục functions/ và api/ trong dự án) làm Backend Proxy để ẩn hoàn toàn API Key và áp dụng Rate-Limit theo từng codeId.'
        ),
        (
            '3. Chấm điểm và Giám sát thi (SilentProctoring) vẫn phụ thuộc phía Client',
            'SilentProctoring.tsx phát hiện chuyển tab, thoát fullscreen, nhận diện khuôn mặt/âm thanh bằng JS trên máy học sinh, và kết quả làm bài được client gửi lên edu_submissions. Học sinh am hiểu DevTools có thể can thiệp.',
            'Chúng em thừa nhận mọi cơ chế chống gian lận thuần phía trình duyệt đều chỉ mang tính răn đe và hỗ trợ giám sát trên lớp. Để nâng cao độ tin cậy cho các kỳ thi chính thức, bước tiếp theo nhóm sẽ chuyển logic chấm điểm và tính thời gian làm bài lên Cloud Functions (Server-side Grading), đồng thời không trả đáp án đúng về client trước khi hết giờ.'
        ),
        (
            '4. Nguy cơ "ảo giác" (Hallucination) và độ trễ của AI khi sinh/thẩm định đề Vật lí',
            'Trong aiService.ts, dù đã có RAG (findRelevantChunks) và cleanJsonString, các mô hình LLM đôi khi vẫn tính toán sai số học với bài toán Vật lí nhiều bước hoặc sinh JSON thiếu dấu đóng ngoặc khi đề dài.',
            'Trong LC Edu, chúng em định vị AI ở vai trò trợ lý gợi ý và kiểm định sơ bộ, tuyệt đối không tự động xuất bản đề mà không có giáo viên duyệt. Ở ExamAuditSection.tsx, kết quả thẩm định AI chỉ là điểm tham chiếu kèm nhận xét để giáo viên rà soát nhanh chuẩn GDPT 2018 trước khi bấm Xuất bản.'
        ),
        (
            '5. Giới hạn mô hình Vật lí (Góc bé ở Con lắc đơn & Ma sát tuyến tính)',
            'Trong oscillationMath.ts, chu kỳ T = 2π√(l/g) và phần công thức tối ưu cho dao động điều hòa góc bé (α₀ ≤ 10°); hệ số ma sát dùng hằng số cố định damping = 0.35 nhân vận tốc tuyến tính (-damping * vel), chưa mô phỏng lực cản phi tuyến (-bv²) hay ma sát khô Coulomb.',
            'Chúng em cố ý giới hạn như vậy để bám sát chuẩn kiến thức Chương trình GDPT 2018 Vật lí 11, tránh gây nhiễu nhận thức cho học sinh. Trong phiên bản mở rộng cho học sinh chuyên/ôn HSG, nhóm sẽ bổ sung công tắc "Chế độ phi tuyến thực tế" sử dụng tích phân Elliptic và lực cản khí động học.'
        ),
        (
            '6. Phụ thuộc kết nối Internet & Chưa hỗ trợ Offline hoàn toàn (PWA)',
            'Các thư viện Firebase SDK trong quizRealtimeService.ts hay cloudSync.ts được import động qua CDN (gstatic.com), và ứng dụng chưa cấu hình Service Worker cache tài nguyên 3D/PDF để chạy ngoại tuyến.',
            'Nhóm đã tối ưu bằng cách chia nhỏ bundle theo từng module và lưu tạm dữ liệu telemetry vào localStorageStore.ts khi mất mạng. Sắp tới nhóm sẽ đóng gói PWA (Progressive Web App) với Service Worker để phân hệ Phòng thí nghiệm Vật lí 3D có thể chạy mượt ngay cả khi không có Internet.'
        )
    ]

    for title, cause, answer in flaws:
        add_heading_styled(doc, title, level=2)
        add_body_p(doc, cause, bold_prefix='• Biểu hiện / Nguyên nhân trong code: ', indent=0.4)
        add_body_p(doc, answer, bold_prefix='• Cách trả lời khéo léo trước giám khảo: ', indent=0.4)

    # ==========================================
    # PHẦN 4: BỘ CÂU HỎI DỰ ĐOÁN
    # ==========================================
    doc.add_page_break()
    add_heading_styled(doc, 'PHẦN 4: BỘ CÂU HỎI DỰ ĐOÁN CỦA GIÁM KHẢO & GỢI Ý TRẢ LỜI', level=1)

    qa_groups = [
        ('Nhóm 1: Giám khảo Công nghệ & Lập trình', [
            (
                'Câu 1: Tại sao dùng thuật toán Velocity-Verlet mà không dùng Euler hay Runge-Kutta bậc 4 (RK4)?',
                'Euler bậc 1 gây tích lũy sai số năng lượng rất nhanh, làm vật tự tăng biên độ ảo. RK4 chính xác cao nhưng tốn 4 lần tính đạo hàm mỗi bước và không bảo toàn cấu trúc năng lượng (symplectic) về dài hạn. Velocity-Verlet (trong oscillationMath.ts) là thuật toán symplectic bậc 2, chỉ tính lực 1 lần mỗi bước nhưng giữ cơ năng ổn định suốt hàng nghìn chu kỳ, rất lý tưởng cho 60 FPS trên web.'
            ),
            (
                'Câu 2: Làm thế nào để vẽ đồng thời cảnh 3D Three.js, vòng tròn pha và 5 đồ thị 2D ở 60 FPS mà React không bị giật lag?',
                'Nhóm tách luồng render đồ họa khỏi chu kỳ re-render của React: giữ trạng thái tức thời trong simRef và historyRef (useRef). Vòng lặp requestAnimationFrame đọc trực tiếp từ simRef để cập nhật lưới lò xo 3D và vẽ lên HiDPI Canvas (TelemetryPanel.tsx), đồng thời gỡ bỏ CSS transition trên thanh năng lượng Wđ, Wt để thanh di chuyển tức thời.'
            ),
            (
                'Câu 3: Tại sao dự án vừa có React/TypeScript, vừa có Firebase, lại vừa có Rust (crates/lcedu-status-engine)?',
                'React/TypeScript đảm nhiệm UI/UX linh hoạt; Firebase làm BaaS đồng bộ thời gian thực với chi phí thấp; còn Rust được nhóm thử nghiệm cho phần lõi nghiệp vụ của Status LC (kiểm tra quyền sở hữu, làm sạch payload) nhằm học hỏi tư duy thiết kế phần mềm an toàn bộ nhớ và chống lỗi dữ liệu đầu vào.'
            ),
            (
                'Câu 4: Hệ thống analytics làm sao biết học sinh thực sự đang học chứ không phải mở tab web rồi bỏ đi?',
                'Trong AnalyticsTracker (src/analytics/tracker.ts), hệ thống lắng nghe sự kiện visibilitychange (Page Visibility API). Khi học sinh chuyển tab hoặc thu nhỏ trình duyệt, bộ đếm thời gian hoạt động tự động tạm dừng và cộng dồn vào totalInactiveTime, giúp đo chính xác thời gian tương tác thực chất.'
            )
        ]),
        ('Nhóm 2: Giám khảo Chuyên môn Vật lí & Sư phạm', [
            (
                'Câu 5: Đã có PhET và GeoGebra, tại sao phải tự lập trình lại? Điểm khác biệt cốt lõi là gì?',
                'PhET là công cụ đóng, tiếng Anh, thiếu đồng bộ 3 trong 1 theo SGK Việt Nam và chỉ tương tác 1 chiều. LC Edu giải quyết 3 khoảng trống: (1) Đồng bộ 3 trong 1 thời gian thực; (2) Tương tác 2 chiều từ ngay trên công thức toán học; (3) Tích hợp liền mạch vào Quy trình 4 bước (Thí nghiệm → Lí thuyết → Quiz → Kiểm tra GDPT 2018).'
            ),
            (
                'Câu 6: Trong mô phỏng Con lắc lò xo thẳng đứng, xử lý lực đàn hồi và lực kéo về như thế nào để học sinh không nhầm lẫn?',
                'Trong computeInstantaneousState (oscillationMath.ts), hệ thống tính riêng lực kéo về Fkv = -kx (hướng về VTCB O) và lực đàn hồi Fđh = -k(Δl₀ + x) với Δl₀ = mg/k. Trên 3D, lò xo thể hiện đúng trạng thái dãn/nén thực tế kèm nút bật/tắt riêng từng vector để học sinh đối chiếu trực tiếp.'
            ),
            (
                'Câu 7: Nếu học sinh kéo con lắc đơn lên góc lớn hơn 10°, mô phỏng có còn đúng với T = 2π√(l/g) không?',
                'Khi góc lệch lớn, dao động không còn điều hòa và chu kỳ thực lớn hơn 2π√(l/g). Trong oscillationMath.ts, gia tốc góc đã dùng - (g/l)sin(x), nhưng giao diện và công thức chủ động tối ưu cho vùng góc bé (α₀ ≤ 10°) để khớp chuẩn kiến thức Vật lí 11 GDPT 2018.'
            ),
            (
                'Câu 8: Việc cho dùng mô phỏng và thanh trượt công thức tự tính có làm học sinh lười tư duy đại số trên giấy không?',
                'Mô phỏng chỉ đóng vai trò giảm tải nhận thức thừa ở Bước 1 (hình dung hiện tượng) và kiểm chứng suy luận ở Bước 4. Giáo viên vẫn yêu cầu học sinh giải thích bản chất và biến đổi công thức trên giấy trước khi mở mô phỏng kiểm tra.'
            )
        ]),
        ('Nhóm 3: Giám khảo Thực nghiệm & Tính thực tiễn', [
            (
                'Câu 9: Thực nghiệm chỉ làm Pre-test/Post-test trên 1 lớp 11A4 (N = 35) mà không có lớp đối chứng, làm sao chứng minh tăng điểm là do LC Edu?',
                'Dù hạn chế về cỡ mẫu, nhóm đã dùng kiểm định paired t-test cho thấy sự cải thiện có ý nghĩa thống kê (t = 2,32, p < 0,05, Cohen\'s d = 0,39) và đối chiếu chéo với khảo sát ẩn danh: 92,8% học sinh xác nhận chính mô phỏng 3 trong 1 giúp hiểu bản chất Wđ, Wt biến thiên chu kỳ T/2 và đọc được đồ thị.'
            ),
            (
                'Câu 10: Tại sao điểm trung bình tăng (6,83 → 7,33) nhưng điểm thấp nhất lại giảm (3,8 → 2,7) và độ lệch chuẩn tăng (1,52 → 1,77)?',
                'Bài Post-test có độ khó và tỷ trọng câu hỏi vận dụng đồ thị cao hơn Pre-test. Nhóm khá – trung bình tiếp thu tốt mô phỏng nên bứt phá lên mức Giỏi (31,4% → 51,4%), trong khi một vài em mất gốc toán lượng giác gặp khó khi đề phân hóa hơn. Đây là cơ sở để nhóm bổ sung kịch bản cơ bản và LCAI kèm cặp riêng cho nhóm yếu.'
            ),
            (
                'Câu 11: Chi phí vận hành mỗi tháng bao nhiêu? Nếu 1.000 học sinh truy cập cùng lúc hệ thống có sập không?',
                'Hiện tại hệ thống chạy trên Firebase Spark Plan (miễn phí), ImgBB và Gemini API gói miễn phí nên chi phí gần như 0 đồng. Vì Frontend là SPA tĩnh qua CDN và mô phỏng tính toán 100% ở client-side, server không bị quá tải bởi mô phỏng khi 1.000 học sinh mở cùng lúc.'
            ),
            (
                'Câu 12: Nếu áp dụng cho các môn học khác hoặc trường khác, giáo viên có phải biết lập trình không?',
                'Hoàn toàn không. Giáo viên chỉ cần vào Cổng Giáo viên (/teacher/), dùng trình soạn thảo LCRichEditor, AI chuyển đổi giáo án từ Word/PDF, tạo đề 3 phần hoặc mở Quiz LC. Kiến trúc module của LC Edu cũng cho phép cắm thêm các phòng thí nghiệm mới cho các môn khác dễ dàng.'
            )
        ])
    ]

    for g_title, qas in qa_groups:
        add_heading_styled(doc, g_title, level=2)
        for q, a in qas:
            add_body_p(doc, q, bold_prefix='• ', space_after=2)
            add_body_p(doc, a, bold_prefix='  → Gợi ý trả lời: ', indent=0.4, space_after=6)

    out_path = os.path.join('documents', 'Kich_Ban_Thuyet_Trinh_va_Phan_Bien_LC_Edu.docx')
    os.makedirs('documents', exist_ok=True)
    doc.save(out_path)
    print(f'Successfully generated: {out_path}')


if __name__ == '__main__':
    build_doc()
