import os
import docx
from docx.shared import Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn


def set_cell_background(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)


def set_cell_margins(cell, top=80, bottom=80, left=110, right=110):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement('w:tcMar')
    for m, val in [('top', top), ('bottom', bottom), ('left', left), ('right', right)]:
        node = OxmlElement(f'w:{m}')
        node.set(qn('w:w'), str(val))
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)


def add_heading(doc, text, level=1):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(12 if level == 1 else 8)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    r.font.name = 'Times New Roman'
    r.bold = True
    if level == 1:
        r.font.size = Pt(14.5)
        r.font.color.rgb = RGBColor(0x1E, 0x3A, 0x8A)
    else:
        r.font.size = Pt(12.5)
        r.font.color.rgb = RGBColor(0x1D, 0x4E, 0xD8)
    return p


def add_table_block(doc, rows):
    headers = [
        'Tình huống / Câu hỏi thực tế',
        'Công nghệ / Giao thức chuẩn',
        'Định danh trong mã nguồn LC Edu',
        'Nguyên lý hoạt động chi tiết'
    ]
    col_widths = [Cm(3.9), Cm(3.2), Cm(4.2), Cm(5.2)]

    table = doc.add_table(rows=1, cols=4)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = 'Table Grid'

    hdr_cells = table.rows[0].cells
    for i, h in enumerate(headers):
        hdr_cells[i].width = col_widths[i]
        set_cell_background(hdr_cells[i], '1E3A8A')
        set_cell_margins(hdr_cells[i], top=90, bottom=90, left=100, right=100)
        p = hdr_cells[i].paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(h)
        r.font.name = 'Times New Roman'
        r.font.size = Pt(10.5)
        r.bold = True
        r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)

    for r_idx, row_vals in enumerate(rows):
        cells = table.add_row().cells
        bg = 'F8FAFC' if r_idx % 2 == 1 else 'FFFFFF'
        for c_idx, val in enumerate(row_vals):
            cells[c_idx].width = col_widths[c_idx]
            set_cell_background(cells[c_idx], bg)
            set_cell_margins(cells[c_idx], top=75, bottom=75, left=100, right=100)
            p = cells[c_idx].paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.1
            r = p.add_run(val)
            r.font.name = 'Times New Roman'
            r.font.size = Pt(10)
            if c_idx == 0:
                r.bold = True


def build_catalog():
    doc = docx.Document()
    for section in doc.sections:
        section.page_width = Cm(21.0)
        section.page_height = Cm(29.7)
        section.top_margin = Cm(1.8)
        section.bottom_margin = Cm(1.8)
        section.left_margin = Cm(2.2)
        section.right_margin = Cm(2.0)

    style = doc.styles['Normal']
    style.font.name = 'Times New Roman'
    style.font.size = Pt(11.5)

    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_after = Pt(4)
    r_t = p_title.add_run('DANH MỤC TRA CỨU NGUYÊN LÝ HOẠT ĐỘNG & MÃ NGUỒN LC EDU')
    r_t.font.name = 'Times New Roman'
    r_t.font.size = Pt(15.5)
    r_t.bold = True
    r_t.font.color.rgb = RGBColor(0x1E, 0x3A, 0x8A)

    p_sub = doc.add_paragraph()
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_sub.paragraph_format.space_after = Pt(10)
    r_s = p_sub.add_run('Tổng hợp theo tình huống câu hỏi vấn đáp — Bao phủ toàn bộ luồng xử lý chuyên sâu')
    r_s.font.name = 'Times New Roman'
    r_s.font.size = Pt(11.5)
    r_s.italic = True
    r_s.font.color.rgb = RGBColor(0x47, 0x55, 0x69)

    groups = [
        ('NHÓM 1: KIẾN TRÚC WEB, ĐIỀU HƯỚNG & CHỐNG LỖI', [
            (
                'Web chạy theo cơ chế nào? Tại sao chuyển trang (Tài liệu, Thí nghiệm, Quiz) mà Navbar không bị tải lại?',
                'Unified SPA (Single Page Application) + HTML5 History API (pushState) + Persistent AppShell',
                'src/components/Navbar.tsx, src/admin/edu/AppShell.tsx, /assets/admin-edu-dist/bundle.js',
                'Toàn bộ app là 1 SPA thống nhất. Khi bấm menu, URL đổi qua pushState và vùng <main id="lc-app-main-viewport"> hoán đổi component con tức thì, giữ nguyên Navbar cố định ở trên.'
            ),
            (
                'Nếu 1 phân hệ con bị lỗi code (crash), làm sao để không bị trắng toàn bộ trang web?',
                'React Error Boundary Pattern',
                'AppViewErrorBoundary (src/admin/edu/components/AppViewErrorBoundary.tsx)',
                'Bọc quanh vùng nội dung chính <main>. Khi component con văng lỗi runtime, ErrorBoundary bắt lỗi và hiện giao diện khôi phục tại chỗ, Navbar vẫn hoạt động bình thường.'
            )
        ]),
        ('NHÓM 2: CƠ CHẾ HOẠT ĐỘNG REALTIME (ĐỒNG BỘ THỜI GIAN THỰC)', [
            (
                'Cách mà trang Quiz LC đồng bộ câu hỏi, điểm số và Ma trận lớp realtime giữa giáo viên và hàng chục học sinh?',
                'Cloud Firestore Realtime Listeners (onSnapshot) qua WebChannel/gRPC',
                'quizRealtimeService.ts, TeacherQuizApp.tsx, StudentQuizApp.tsx, collection quiz_rooms/{pin}',
                'Giáo viên tạo phòng sinh mã PIN 6 số. Cả giáo viên và học sinh đăng ký lắng nghe (onSnapshot) trên document quiz_rooms/{pin}. Khi 1 bên cập nhật, Firebase đẩy thay đổi về mọi màn hình trong < 1 giây.'
            ),
            (
                'Cách hệ thống theo dõi tiến độ làm bài kiểm tra và log vi phạm realtime?',
                'Firestore Realtime Subscription + Append-only Log Subcollection',
                'edu_exam_progress, edu_exam_sessions/{id}/logs, appendRealtimeProctoringLog (firebaseService.ts)',
                'Trong lúc học sinh làm bài, mọi thay đổi câu trả lời hoặc cảnh báo từ SilentProctoring được đẩy lên Firestore theo thời gian thực để giáo viên giám sát.'
            ),
            (
                'Cách Bảng tin Status LC cập nhật lượt thích, bình luận, khảo sát tức thì?',
                'Firestore Realtime Listener + Rust State Validation',
                'src/status/services/statusService.ts, crates/lcedu-status-engine/src/lib.rs, status_posts',
                'Lắng nghe thay đổi trên collection status_posts và subcollection comments; dữ liệu tương tác được kiểm tra hợp lệ trước khi đồng bộ đa người dùng.'
            )
        ]),
        ('NHÓM 3: LUỒNG XỬ LÝ CHUYÊN SÂU CỦA BÀI KIỂM TRA (EXAM ENGINE & RUNNER)', [
            (
                'Luồng tải đề và nhận diện định dạng đề thi (đề tương tác vs đề PDF + Phiếu trả lời) diễn ra thế nào?',
                'Versioned Schema Parser + PDF Canvas Renderer',
                'parseExamAny (src/admin/edu/engines/index.ts), e_1_10_23_2329.ts, e_0_0_0_0.ts, ExamReader.tsx',
                'Khi học sinh mở đề, hệ thống đọc JSON từ Firestore quizzes/{quizId}, đưa qua parseExamAny để chuẩn hóa các trường (câu hỏi, attachedDocument, examDisplayMode, examVariants). Nếu là đề PDF, hệ thống render từng trang qua PDF Canvas HiDPI kèm Phiếu trả lời bên phải.'
            ),
            (
                'Cơ chế trộn đề và sinh nhiều mã đề (chống quay cóp) hoạt động ra sao?',
                'Deterministic/Random Variant Shuffling',
                'ExamVariantModal.tsx, examPersonalization.ts, RunnerTab.tsx',
                'Giáo viên bật đảo câu hỏi trong từng phần hoặc tạo nhiều mã đề (examVariants). Khi học sinh vào thi, hệ thống gán hoặc xáo trộn thứ tự câu hỏi trong cùng nhóm dạng câu và đảo thứ tự phương án A/B/C/D.'
            ),
            (
                'Trong lúc học sinh làm bài, tiến độ và đồng hồ đếm ngược được xử lý thế nào để lỡ F5 không mất bài?',
                'Realtime Progress Sync + Local Draft Persistence',
                'RunnerTab.tsx, edu_exam_progress, ExamStartScreen.tsx',
                'Mỗi khi học sinh chọn đáp án, trạng thái bài làm được đồng bộ lên edu_exam_progress và lưu dự phòng cục bộ. Đồng hồ đếm ngược tính theo thời gian chuẩn của bài thi; hết giờ hệ thống tự động gọi hàm nộp bài.'
            ),
            (
                'Hệ thống chấm điểm đề thi chuẩn GDPT 2018 (3 phần) theo công thức nào?',
                'Rule-based Multi-part Grading Engine',
                'RunnerTab.tsx, RunnerResultModal.tsx, normalizeShortDecimalAnswer (aiService.ts), edu_submissions',
                'Phần I (4 lựa chọn): đúng +0.25đ/câu. Phần II (Đúng/Sai 4 ý): đúng 1 ý = 0.1đ, 2 ý = 0.25đ, 3 ý = 0.5đ, 4 ý = 1.0đ. Phần III (Trả lời ngắn): chuẩn hóa dấu phẩy thành chấm, tối đa 4 ký tự, khớp đáp án số. Kết quả lưu vào edu_submissions.'
            )
        ]),
        ('NHÓM 4: LUỒNG HOẠT ĐỘNG CỦA TÍNH NĂNG GIÁM SÁT THI (SILENT PROCTORING)', [
            (
                'Khi bắt đầu thi thật, hệ thống khởi tạo giám sát và kiểm tra thiết bị như thế nào?',
                'WebRTC MediaDevices API + Audio Baseline Calibration',
                'SilentProctoring.tsx, ProctoringConfigModal.tsx, baselineDb',
                'Nếu đề bật chế độ thi thật (runnerMode === "exam") và có cấu hình giám sát, hệ thống yêu cầu bật toàn màn hình, xin quyền Camera/Micro, đo độ ồn nền (baselineDb) và chặn vào thi nếu thiếu thiết bị bắt buộc.'
            ),
            (
                'Hệ thống phát hiện thí sinh thoát toàn màn hình hoặc chuyển tab để tra Google bằng cách nào?',
                'Fullscreen API + Page Visibility API + Auto-Ban Counter',
                'SilentProctoring.tsx (fullscreenchange, visibilitychange, maxFullscreenExits, onAutoSubmitExam)',
                'Lắng nghe sự kiện fullscreenchange và visibilitychange. Mỗi lần vi phạm tăng biến đếm fullscreenExitCount, hiện modal cảnh báo và ghi log SCREEN_FULLSCREEN_EXIT / TAB_SWITCH. Vượt quá maxFullscreenExits (mặc định 3 lần) sẽ kích hoạt onAutoSubmitExam thu bài ngay.'
            ),
            (
                'Tính năng AI phát hiện quay mặt, nhiều người, nói chuyện trên thiết bị chạy thế nào?',
                'On-device Computer Vision & Audio Classification',
                'faceTrackerService.ts, onDeviceProctoringModels.ts (detectFacesOnVideo, classifyAudioSamples)',
                'Định kỳ quét khung hình từ thẻ <video> ẩn và mẫu âm thanh từ Micro ngay trên trình duyệt (không gửi video thô lên server). Nếu liên tiếp phát hiện không thấy mặt (FACE_NOT_FOUND), nhiều mặt (MULTIPLE_FACES), nhìn đi chỗ khác (LOOKING_AWAY), camera đứng hình (CAMERA_FROZEN) hoặc có tiếng nói (SPEAKING_DETECTED) sẽ ghi nhận vi phạm.'
            ),
            (
                'Ảnh bằng chứng và video giám sát được bảo vệ chống giả mạo và lưu trữ ra sao?',
                'Digital Watermarking + Chunked Media Storage + Realtime Log',
                'proctoringWatermark.ts (embedEvidenceIdInImage, drawVideoBarcode), proctoringMediaStore.ts (saveMediaChunk), edu_exam_sessions/{id}/logs',
                'Ảnh chụp ngẫu nhiên hoặc ảnh lúc vi phạm được đóng dấu chìm evidenceId và mã vạch thời gian lên khung hình, lưu tạm thành từng đoạn (media chunk) và đẩy log kèm mức độ (low/medium/high) lên Firestore.'
            )
        ]),
        ('NHÓM 5: CÁCH HỆ THỐNG LƯU TRỮ & QUẢN LÝ DỮ LIỆU', [
            (
                'Cách hệ thống lưu trữ dữ liệu người dùng, bài học, đề thi và lớp học?',
                'Cloud Firestore (NoSQL Document Database) + Sequential CodeID',
                'users/{codeId}, quizzes/{quizId}, lc_quizzes, learn_lessons, edu_classes, edu_submissions',
                'Mọi dữ liệu người dùng lưu theo khóa tuần tự CodeID (0000, 0001...) thay vì email. Đề thi, bài học, lớp học lưu dạng JSON document trên Firestore.'
            ),
            (
                'Cách hệ thống lưu trữ hình ảnh, file PDF đề thi / bài giảng dung lượng lớn?',
                'ImgBB Cloud CDN (WebP) + Firestore File Chunking',
                'LCRichEditor.tsx (ImgBB upload), uploadFileToCloudChunks / file_chunks (firebaseService.ts)',
                'Ảnh từ trình soạn thảo được nén sang WebP và đẩy lên ImgBB lấy URL. File PDF/Word lớn được chia nhỏ thành các chunk lưu trong subcollection file_chunks của Firestore.'
            ),
            (
                'Làm sao tránh lỗi crash khi lưu object có trường undefined lên Firestore?',
                'Recursive Payload Sanitization',
                'cleanFirestoreData (quizRealtimeService.ts), sanitizeForFirestore (cloudSync.ts)',
                'Firestore từ chối giá trị undefined. Mọi dữ liệu trước khi gọi setDoc/updateDoc đều đi qua hàm đệ quy lọc bỏ toàn bộ key undefined.'
            )
        ]),
        ('NHÓM 6: XÁC THỰC, ĐỊNH DANH & BẢO MẬT', [
            (
                'Đăng nhập bằng LCID hoạt động như thế nào? Tại sao không dùng Email làm khóa chính?',
                'Custom LCID Mapping + Firebase Auth + Multi-Account Session',
                'lceduAuthService.ts, canonical-auth.js, nd-accounts.js, lcids, code_ids',
                'Người dùng nhập LCID, hệ thống tra bảng lcids → code_ids → users/{codeId} để xác thực. Cách này giúp đổi tên hiển thị hoặc email khôi phục mà không làm mất dữ liệu học tập.'
            ),
            (
                'Hệ thống phân quyền Học sinh / Giáo viên / Admin / Owner bằng cách nào?',
                'Dynamic RBAC (Role-Based Access Control) trong Firestore Rules',
                'firestore.rules: isSignedIn(), isCallerTeacherOrAdmin(), isCallerAdmin()',
                'Kiểm tra kết hợp Custom Claims trong JWT token và trường role/eduRole/adminLevel trên hồ sơ users/{codeId} để cấp quyền tạo đề, duyệt bài hoặc quản trị.'
            )
        ]),
        ('NHÓM 7: MÔ PHỎNG VẬT LÍ 3D/2D & CÔNG THỨC TOÁN-LÍ', [
            (
                'Cách web tính toán mô phỏng dao động mượt 60 FPS mà không bị sai số năng lượng?',
                'Velocity-Verlet Symplectic Integrator + requestAnimationFrame + Ref-based Loop',
                'stepOscillation (oscillationMath.ts), useOscillationEngine.ts, PhysicsLab3DCanvas.tsx',
                'Mỗi khung hình (~16ms), Velocity-Verlet cập nhật vận tốc nửa bước và vị trí mới giúp bảo toàn cơ năng W = const. Vòng lặp đọc từ simRef tránh re-render React.'
            ),
            (
                'Cách hệ thống đồng bộ 2 chiều khi học sinh sửa trực tiếp số trên công thức?',
                'Bidirectional Binding + Inverse Physics Solver',
                'setVelocityInstant, setDisplacementInstant, setOmegaDirect (useOscillationEngine.ts)',
                'Giải ngược từ hệ thức độc lập thời gian A² = x² + (v/ω)² để cập nhật đồng thời vật 3D, vòng tròn pha và đồ thị.'
            ),
            (
                'Cách web vẽ đồ thị sắc nét trên màn hình Retina và hiển thị công thức Toán-Lí?',
                'HiDPI HTML5 Canvas (devicePixelRatio) + TipTap + KaTeX',
                'TelemetryPanel.tsx, LCRichEditor.tsx, LatexRenderer.tsx',
                'Canvas nhân kích thước với devicePixelRatio. Công thức gõ trong TipTap được KaTeX render thành HTML/CSS siêu nhẹ.'
            )
        ]),
        ('NHÓM 8: TRÍ TUỆ NHÂN TẠO (LCAI), BÀI GIẢNG SỐ & ANALYTICS', [
            (
                'Trợ lý LCAI và tính năng Thẩm định đề GDPT 2018 hoạt động ra sao?',
                'Gemini REST API + Model Auto-Discovery + RAG + JSON Sanitizer',
                'lcaiApiService.ts (executeLCAIApiCall, callLCAIDirect), aiService.ts (cleanJsonString), ExamAuditSection.tsx',
                'Tự động dò model Gemini khả dụng, ghép LCAI_GLOBAL_PERSONA + ngữ cảnh bài học/đề thi, gọi API và làm sạch JSON trả về để chấm điểm chuẩn 3 phần GDPT 2018.'
            ),
            (
                'Luồng chuyển đổi giáo án Word/PDF sang bài giảng số A4 và liên kết bài tập hoạt động thế nào?',
                'AI Document-to-Block Parser + A4 Canvas Layout',
                'TeacherLearnEditorApp.tsx, learnAiService.ts, LearnLessonDetailApp.tsx, PdfCanvasViewer.tsx',
                'Giáo viên tải lên Word/PDF, AI bóc tách cấu trúc thành các khối (Tiêu đề, LaTeX, Đồ thị) trên khung A4 và gắn danh sách đề ôn tập (attachedExams) ngay dưới bài học.'
            ),
            (
                'Hệ thống đo lường dữ liệu thực nghiệm STEM thu thập những gì?',
                'Multi-provider Telemetry (PostHog, Mixpanel, Clarity) + Active Timer',
                'src/analytics/tracker.ts, providers.ts, cloudSync.ts, StemReportPanel.tsx',
                'Đo thời gian tương tác thực chất (trừ thời gian tab ẩn qua visibilitychange), bắt rage click, gửi lên 3 nền tảng analytics và đồng bộ Firestore stem_analytics_records.'
            ),
            (
                'Hệ thống kiểm thử tự động (Vitest) và kiểm tra sức khỏe mã nguồn hoạt động ra sao?',
                'Vitest Unit/Component Testing + AST Syntax & Config Health Check',
                'npm test (vitest), oscillationMath.test.ts, hashtagAndMath.test.tsx, postCard.test.tsx, replyPrivacyLcaI.test.tsx, tools/check_system_health.js (npm run check)',
                'Vitest chạy kiểm thử đơn vị (unit test) cho lõi toán học mô phỏng (oscillationMath.test.ts) và kiểm thử component/logic Status LC (3 file test). Trước mỗi lần build/deploy, npm run check quét AST toàn bộ file .js/.ts/.tsx/.html/.json và đồng bộ phiên bản.'
            )
        ])
    ]

    for g_title, rows in groups:
        add_heading(doc, g_title, level=1)
        add_table_block(doc, rows)

    out_path = os.path.join('documents', 'Danh_Muc_Tra_Cuu_Ky_Thuat_LC_Edu.docx')
    os.makedirs('documents', exist_ok=True)
    doc.save(out_path)
    print(f'Successfully generated: {out_path}')


if __name__ == '__main__':
    build_catalog()
