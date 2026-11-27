# -*- coding: utf-8 -*-
"""
Script tao file Word (.docx) Phieu khao sat hoc sinh lop 11A4
sau khi su dung he thong mo phong so LC Edu (Vat li 11 - GDPT 2018)
"""

import os
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

def set_cell_background(cell, fill_hex):
    """Đặt màu nền cho ô"""
    shading_elm = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shading_elm)

def set_cell_margins(cell, top=120, bottom=120, left=160, right=160):
    """Đặt padding cho ô (dxa: 20 dxa = 1 pt)"""
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement('w:tcMar')
    for m, val in [('w:top', top), ('w:bottom', bottom), ('w:left', left), ('w:right', right)]:
        node = OxmlElement(m)
        node.set(qn('w:w'), str(val))
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)

def set_table_borders(table, color="D1D5DB", sz="4", val="single"):
    """Đặt viền thanh lịch cho bảng"""
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>\n'
        f'  <w:top w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>\n'
        f'  <w:bottom w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>\n'
        f'  <w:left w:val="none"/>\n'
        f'  <w:right w:val="none"/>\n'
        f'  <w:insideH w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>\n'
        f'  <w:insideV w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>\n'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)

def build_survey_docx():
    doc = docx.Document()
    
    # Cấu hình lề trang chuẩn A4
    for section in doc.sections:
        section.top_margin = Inches(0.75)
        section.bottom_margin = Inches(0.75)
        section.left_margin = Inches(0.9)
        section.right_margin = Inches(0.75)
        section.page_width = Inches(8.27)   # A4
        section.page_height = Inches(11.69) # A4

    # Định nghĩa màu sắc và phông chữ
    PRIMARY_COLOR = RGBColor(26, 86, 219)     # Xanh dương đậm (#1A56DB)
    TEXT_COLOR = RGBColor(31, 41, 55)         # Xám than (#1F2937)
    MUTED_COLOR = RGBColor(107, 114, 128)     # Xám nhạt (#6B7280)
    
    # ---------------- HEADER TỔ CHỨC ----------------
    table_header = doc.add_table(rows=1, cols=2)
    table_header.alignment = WD_TABLE_ALIGNMENT.CENTER
    table_header.autofit = False
    table_header.columns[0].width = Inches(4.2)
    table_header.columns[1].width = Inches(2.4)
    
    c0 = table_header.cell(0, 0)
    p0 = c0.paragraphs[0]
    p0.alignment = WD_ALIGN_PARAGRAPH.LEFT
    r0_1 = p0.add_run("TRƯỜNG THPT LỘC AN\n")
    r0_1.font.name = "Times New Roman"
    r0_1.font.size = Pt(11)
    r0_1.font.bold = True
    r0_2 = p0.add_run("DỰ ÁN NGHIÊN CỨU KHOA HỌC KỸ THUẬT")
    r0_2.font.name = "Times New Roman"
    r0_2.font.size = Pt(10.5)
    r0_2.font.italic = True
    
    c1 = table_header.cell(0, 1)
    p1 = c1.paragraphs[0]
    p1.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r1_1 = p1.add_run("MẪU KHẢO SÁT SỐ 02\n")
    r1_1.font.name = "Times New Roman"
    r1_1.font.size = Pt(11)
    r1_1.font.bold = True
    r1_1.font.color.rgb = PRIMARY_COLOR
    r1_2 = p1.add_run("Đối tượng: Học sinh 11A4")
    r1_2.font.name = "Times New Roman"
    r1_2.font.size = Pt(10)
    
    # Gạch ngang mỏng
    p_div = doc.add_paragraph()
    p_div.paragraph_format.space_before = Pt(4)
    p_div.paragraph_format.space_after = Pt(12)
    r_div = p_div.add_run("―" * 55)
    r_div.font.color.rgb = RGBColor(209, 213, 219)
    p_div.alignment = WD_ALIGN_PARAGRAPH.CENTER

    # ---------------- TIÊU ĐỀ CHÍNH ----------------
    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_after = Pt(4)
    r_title = p_title.add_run("PHIẾU KHẢO SÁT Ý KIẾN HỌC SINH SAU TRẢI NGHIỆM\n")
    r_title.font.name = "Times New Roman"
    r_title.font.size = Pt(15)
    r_title.font.bold = True
    r_title.font.color.rgb = PRIMARY_COLOR
    
    r_sub = p_title.add_run("ĐÁNH GIÁ CẢM NHẬN VÀ HIỆU QUẢ HỌC TẬP VỚI HỆ THỐNG LC EDU\n")
    r_sub.font.name = "Times New Roman"
    r_sub.font.size = Pt(13)
    r_sub.font.bold = True
    r_sub.font.color.rgb = TEXT_COLOR
    
    r_topic = p_title.add_run("Chuyên đề: Dao động cơ học (Vật lí 11 - Chương trình GDPT 2018)")
    r_topic.font.name = "Times New Roman"
    r_topic.font.size = Pt(11)
    r_topic.font.italic = True

    # ---------------- LỜI NGỎ ----------------
    p_intro = doc.add_paragraph()
    p_intro.paragraph_format.space_before = Pt(8)
    p_intro.paragraph_format.space_after = Pt(8)
    p_intro.paragraph_format.line_spacing = 1.15
    
    r_hi = p_intro.add_run("Chào tất cả các bạn lớp 11A4 chúng mình!\n")
    r_hi.font.name = "Times New Roman"
    r_hi.font.size = Pt(11)
    r_hi.font.bold = True
    
    r_body = p_intro.add_run(
        "Nhóm chúng mình thực hiện phiếu khảo sát này nhằm lắng nghe những cảm nhận, trải nghiệm thực tế "
        "và đánh giá chân thành của các bạn sau thời gian lớp mình cùng học và ôn tập chuyên đề Dao động cơ học (Vật lí 11) "
        "kết hợp với hệ thống LC Edu (từ việc theo dõi thầy cô giảng bằng Phòng thí nghiệm ảo Vật lí, tự thao tác trên "
        "điện thoại/máy tính cho đến những giờ thi đấu Quiz kịch tính trên tivi).\n"
        "📌 LƯU Ý: Khảo sát này hoàn toàn ẨN DANH và không dùng để chấm điểm hay xếp loại học tập. "
        "Mọi câu trả lời thẳng thắn, thật lòng của các bạn sẽ là dữ liệu vô cùng quý giá giúp nhóm chúng mình "
        "hoàn thiện đề tài nghiên cứu khoa học kỹ thuật và cùng nhau nâng cấp LC Edu ngày càng hữu ích hơn!"
    )
    r_body.font.name = "Times New Roman"
    r_body.font.size = Pt(10.5)
    r_body.font.italic = True
    
    # Thông tin ẩn danh
    p_info = doc.add_paragraph()
    p_info.paragraph_format.space_after = Pt(12)
    r_info = p_info.add_run("• Ngày khảo sát: ......./......./2026       • Giới tính:  [  ] Nam    [  ] Nữ       • Thiết bị chính: ..............................")
    r_info.font.name = "Times New Roman"
    r_info.font.size = Pt(10.5)
    r_info.font.bold = True

    # =========================================================================
    # PHẦN 1: TRẢI NGHIỆM CÁC TÍNH NĂNG CỐT LÕI CỦA LC EDU
    # =========================================================================
    p_sec1 = doc.add_paragraph()
    p_sec1.paragraph_format.space_before = Pt(10)
    p_sec1.paragraph_format.space_after = Pt(4)
    r_sec1 = p_sec1.add_run("PHẦN I. TRẢI NGHIỆM CÁC TÍNH NĂNG CỐT LÕI CỦA LC EDU TRÊN LỚP VÀ TỰ HỌC")
    r_sec1.font.name = "Times New Roman"
    r_sec1.font.size = Pt(12)
    r_sec1.font.bold = True
    r_sec1.font.color.rgb = PRIMARY_COLOR

    # VỊ TRÍ CHÈN ẢNH 1
    screenshot_1 = "public/screenshots/hinh_4_1_con_lac_lo_xo_ngang.png"
    if os.path.exists(screenshot_1):
        p_img1 = doc.add_paragraph()
        p_img1.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_img1.paragraph_format.space_before = Pt(6)
        p_img1.paragraph_format.space_after = Pt(2)
        doc.add_picture(screenshot_1, width=Inches(5.8))
        
        p_cap1 = doc.add_paragraph()
        p_cap1.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_cap1.paragraph_format.space_after = Pt(8)
        r_cap1 = p_cap1.add_run("Hình 1. Giao diện Phòng thí nghiệm Vật lí LC Edu (Mô hình 3 trong 1: Con lắc, Vòng tròn pha & Đồ thị)")
        r_cap1.font.name = "Times New Roman"
        r_cap1.font.size = Pt(9.5)
        r_cap1.font.italic = True
    else:
        # Khung giả lập
        t_box1 = doc.add_table(rows=1, cols=1)
        t_box1.alignment = WD_TABLE_ALIGNMENT.CENTER
        c = t_box1.cell(0, 0)
        c.width = Inches(6.5)
        set_cell_background(c, "F9FAFB")
        set_cell_margins(c, 200, 200, 200, 200)
        p_b = c.paragraphs[0]
        p_b.alignment = WD_ALIGN_PARAGRAPH.CENTER
        rb = p_b.add_run("📸 [VỊ TRÍ CHÈN ẢNH 1: Giao diện Phòng thí nghiệm Vật lí LC Edu]\n(Mô hình dao động đồng bộ vòng tròn lượng giác và đồ thị)")
        rb.font.italic = True
        rb.font.size = Pt(10)

    # Câu 1
    p_q1 = doc.add_paragraph()
    p_q1.paragraph_format.space_before = Pt(6)
    p_q1.paragraph_format.space_after = Pt(2)
    r_q1 = p_q1.add_run("Câu 1 (*). Bạn thường dùng thiết bị nào nhất khi tự học hoặc truy cập hệ thống LC Edu?")
    r_q1.font.name = "Times New Roman"
    r_q1.font.size = Pt(11)
    r_q1.font.bold = True
    
    opts1 = [
        "A. Điện thoại thông minh (Smartphone).",
        "B. Máy tính để bàn / Laptop cá nhân.",
        "C. Máy tính bảng (Tablet).",
        "D. Chủ yếu theo dõi trên màn hình tivi và máy chiếu tại lớp học."
    ]
    for opt in opts1:
        p_opt = doc.add_paragraph()
        p_opt.paragraph_format.left_indent = Inches(0.25)
        p_opt.paragraph_format.space_after = Pt(1)
        r_opt = p_opt.add_run(f"(  )  {opt}")
        r_opt.font.name = "Times New Roman"
        r_opt.font.size = Pt(10.5)

    # Câu 2: Lưới Likert 5x5
    p_q2 = doc.add_paragraph()
    p_q2.paragraph_format.space_before = Pt(8)
    p_q2.paragraph_format.space_after = Pt(4)
    r_q2 = p_q2.add_run("Câu 2 (*). Bạn hãy đánh giá mức độ đồng ý về các tính năng trong PHÒNG THÍ NGHIỆM VẬT LÍ LC Edu khi học trên lớp và khi tự trải nghiệm:")
    r_q2.font.name = "Times New Roman"
    r_q2.font.size = Pt(11)
    r_q2.font.bold = True

    # Bảng Likert 5 mức độ
    t_q2 = doc.add_table(rows=6, cols=6)
    t_q2.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(t_q2)
    
    headers_q2 = ["Nội dung đánh giá", "1\nHoàn toàn\nkhông đồng ý", "2\nKhông\nđồng ý", "3\nBình\nthường", "4\nĐồng ý", "5\nRất\nđồng ý"]
    col_widths = [Inches(3.3), Inches(0.65), Inches(0.65), Inches(0.65), Inches(0.65), Inches(0.65)]
    
    for i, h in enumerate(headers_q2):
        cell = t_q2.cell(0, i)
        cell.width = col_widths[i]
        set_cell_background(cell, "EBF5FF")
        set_cell_margins(cell, 80, 80, 60, 60)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(h)
        r.font.name = "Times New Roman"
        r.font.size = Pt(9)
        r.font.bold = True

    rows_q2 = [
        "1. Giao diện '3 trong 1' đồng bộ thời gian thực (vật chuyển động, vòng tròn pha, đồ thị) giúp mình hiểu sâu mối liên hệ giữa các đại lượng.",
        "2. Việc nhìn thấy trực tiếp các vector vận tốc (v), gia tốc (a) và lực kéo về (F) đổi chiều giúp mình không còn bị nhầm lẫn dấu âm/dương.",
        "3. Việc tự do chỉnh thông số (m, k, l, g, biên độ A) giúp mình thấy ngay chu kỳ T và đồ thị thay đổi ra sao mà không phải học vẹt công thức.",
        "4. Đồ thị năng lượng chạy trực tiếp giúp mình hiểu rõ vì sao động năng và thế năng biến thiên với chu kỳ T/2.",
        "5. Khả năng tự mô phỏng bài tập trên web giúp mình tự kiểm chứng và tin tưởng hơn vào kết quả bài làm của bản thân."
    ]

    for idx, text in enumerate(rows_q2):
        row_cell = t_q2.cell(idx + 1, 0)
        row_cell.width = col_widths[0]
        set_cell_margins(row_cell, 80, 80, 80, 80)
        p = row_cell.paragraphs[0]
        r = p.add_run(text)
        r.font.name = "Times New Roman"
        r.font.size = Pt(9.5)
        
        for c_idx in range(1, 6):
            cell = t_q2.cell(idx + 1, c_idx)
            cell.width = col_widths[c_idx]
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            p_c = cell.paragraphs[0]
            p_c.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r_c = p_c.add_run("(  )")
            r_c.font.name = "Times New Roman"
            r_c.font.size = Pt(9)

    # VỊ TRÍ CHÈN ẢNH 2
    p_space = doc.add_paragraph()
    p_space.paragraph_format.space_before = Pt(8)
    p_space.paragraph_format.space_after = Pt(2)
    
    t_box2 = doc.add_table(rows=1, cols=1)
    t_box2.alignment = WD_TABLE_ALIGNMENT.CENTER
    c2 = t_box2.cell(0, 0)
    c2.width = Inches(6.6)
    set_cell_background(c2, "F3F4F6")
    set_cell_margins(c2, 140, 140, 160, 160)
    p_b2 = c2.paragraphs[0]
    p_b2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    rb2_1 = p_b2.add_run("📸 [VỊ TRÍ CHÈN ẢNH 2: Hoạt động làm Quiz tập trung trên tivi lớp 11A4]\n")
    rb2_1.font.bold = True
    rb2_1.font.size = Pt(10)
    rb2_1.font.color.rgb = PRIMARY_COLOR
    rb2_2 = p_b2.add_run("(Dành cho giáo viên/nghiên cứu sinh: Chèn ảnh chụp thực tế cả lớp 11A4 đang làm bài thi đấu Quiz và theo dõi bảng xếp hạng trên màn hình tivi lớn)")
    rb2_2.font.italic = True
    rb2_2.font.size = Pt(9)

    # Câu 3: Lưới Likert Quiz trên tivi
    p_q3 = doc.add_paragraph()
    p_q3.paragraph_format.space_before = Pt(8)
    p_q3.paragraph_format.space_after = Pt(4)
    r_q3 = p_q3.add_run("Câu 3 (*). Cảm nhận của bạn về hoạt động THI ĐẤU QUIZ TẬP TRUNG trên màn hình tivi của LC Edu:")
    r_q3.font.name = "Times New Roman"
    r_q3.font.size = Pt(11)
    r_q3.font.bold = True

    t_q3 = doc.add_table(rows=5, cols=6)
    t_q3.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(t_q3)
    
    for i, h in enumerate(headers_q2):
        cell = t_q3.cell(0, i)
        cell.width = col_widths[i]
        set_cell_background(cell, "EBF5FF")
        set_cell_margins(cell, 80, 80, 60, 60)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(h)
        r.font.name = "Times New Roman"
        r.font.size = Pt(9)
        r.font.bold = True

    rows_q3 = [
        "1. Bảng xếp hạng trực tiếp (Leaderboard) trên tivi tạo không khí thi đua rất hào hứng, sôi nổi trong giờ học.",
        "2. Việc bấm giờ trả lời câu hỏi giúp mình rèn phản xạ nhanh và tập trung cao độ hơn.",
        "3. Thầy cô giải thích và chữa bài ngay sau từng câu giúp mình nhớ lâu và nhận ra lỗi sai lập tức.",
        "4. Hoạt động Quiz giúp mình nắm chắc các câu hỏi bản chất lý thuyết và kỹ năng đọc đồ thị cơ bản."
    ]

    for idx, text in enumerate(rows_q3):
        row_cell = t_q3.cell(idx + 1, 0)
        row_cell.width = col_widths[0]
        set_cell_margins(row_cell, 80, 80, 80, 80)
        p = row_cell.paragraphs[0]
        r = p.add_run(text)
        r.font.name = "Times New Roman"
        r.font.size = Pt(9.5)
        
        for c_idx in range(1, 6):
            cell = t_q3.cell(idx + 1, c_idx)
            cell.width = col_widths[c_idx]
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            p_c = cell.paragraphs[0]
            p_c.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r_c = p_c.add_run("(  )")
            r_c.font.name = "Times New Roman"
            r_c.font.size = Pt(9)

    # Câu 4: Checkbox
    p_q4 = doc.add_paragraph()
    p_q4.paragraph_format.space_before = Pt(8)
    p_q4.paragraph_format.space_after = Pt(2)
    r_q4 = p_q4.add_run("Câu 4 (*). Điểm mà bạn cảm thấy ấn tượng và thích thú nhất ở hệ thống LC Edu là gì? (Tích chọn các mục đúng với bạn):")
    r_q4.font.name = "Times New Roman"
    r_q4.font.size = Pt(11)
    r_q4.font.bold = True

    opts4 = [
        "Giao diện phòng thí nghiệm ảo mượt mà, chuyển động chân thực, dễ thao tác.",
        "Vòng tròn lượng giác liên kết trực tiếp với đồ thị dao động theo thời gian thực.",
        "Không khí thi đấu đối kháng, tính điểm và leo hạng kịch tính khi làm Quiz trên tivi.",
        "Truy cập web nhanh chóng, mượt mà trên điện thoại/máy tính mà không cần cài đặt phần mềm.",
        "Tự do chỉnh thông số để thử nghiệm các trường hợp bài toán lạ/khó.",
        "Khác (Ghi rõ): ..................................................................................................................................."
    ]
    for opt in opts4:
        p_opt = doc.add_paragraph()
        p_opt.paragraph_format.left_indent = Inches(0.25)
        p_opt.paragraph_format.space_after = Pt(1.5)
        r_opt = p_opt.add_run(f"[  ]  {opt}")
        r_opt.font.name = "Times New Roman"
        r_opt.font.size = Pt(10)

    # =========================================================================
    # PHẦN 2: MỨC ĐỘ HIỂU BẢN CHẤT VÀ SỰ TIẾN BỘ TRONG GIẢI BÀI TẬP
    # =========================================================================
    p_sec2 = doc.add_paragraph()
    p_sec2.paragraph_format.space_before = Pt(12)
    p_sec2.paragraph_format.space_after = Pt(4)
    r_sec2 = p_sec2.add_run("PHẦN II. MỨC ĐỘ HIỂU BẢN CHẤT VÀ SỰ TIẾN BỘ TRONG GIẢI BÀI TẬP")
    r_sec2.font.name = "Times New Roman"
    r_sec2.font.size = Pt(12)
    r_sec2.font.bold = True
    r_sec2.font.color.rgb = PRIMARY_COLOR

    # Câu 5: Trắc nghiệm
    p_q5 = doc.add_paragraph()
    p_q5.paragraph_format.space_before = Pt(4)
    p_q5.paragraph_format.space_after = Pt(2)
    r_q5 = p_q5.add_run("Câu 5 (*). So với cách học truyền thống (chỉ nhìn hình vẽ tĩnh trong SGK và biến đổi đại số trên bảng), việc học kết hợp hệ thống LC Edu mang lại bước tiến lớn nhất nào cho bạn?")
    r_q5.font.name = "Times New Roman"
    r_q5.font.size = Pt(11)
    r_q5.font.bold = True

    opts5 = [
        "A. Giúp mình 'nhìn thấy' và hình dung được chuyển động, hiểu rõ bản chất hiện tượng trước khi áp dụng công thức.",
        "B. Giúp mình không còn sợ các bài toán đọc đồ thị li độ - thời gian và đồ thị năng lượng.",
        "C. Tạo cảm giác học tập thoải mái, giảm bớt áp lực ghi nhớ máy móc các công thức phức tạp.",
        "D. Chưa thấy có sự khác biệt rõ rệt so với cách học truyền thống trước đây."
    ]
    for opt in opts5:
        p_opt = doc.add_paragraph()
        p_opt.paragraph_format.left_indent = Inches(0.25)
        p_opt.paragraph_format.space_after = Pt(1.5)
        r_opt = p_opt.add_run(f"(  )  {opt}")
        r_opt.font.name = "Times New Roman"
        r_opt.font.size = Pt(10)

    # Câu 6: Lưới Likert kỹ năng
    p_q6 = doc.add_paragraph()
    p_q6.paragraph_format.space_before = Pt(8)
    p_q6.paragraph_format.space_after = Pt(4)
    r_q6 = p_q6.add_run("Câu 6 (*). Bạn hãy tự đánh giá mức độ tiến bộ của bản thân ở các kỹ năng sau sau khi học cùng LC Edu:")
    r_q6.font.name = "Times New Roman"
    r_q6.font.size = Pt(11)
    r_q6.font.bold = True

    headers_q6 = ["Kỹ năng giải bài tập", "1\nKhông\ncải thiện", "2\nCải thiện\nít", "3\nCải thiện\nkhá", "4\nCải thiện\nrõ rệt", "5\nCải thiện\nrất vượt bậc"]
    t_q6 = doc.add_table(rows=5, cols=6)
    t_q6.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(t_q6)

    for i, h in enumerate(headers_q6):
        cell = t_q6.cell(0, i)
        cell.width = col_widths[i]
        set_cell_background(cell, "EBF5FF")
        set_cell_margins(cell, 80, 80, 60, 60)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(h)
        r.font.name = "Times New Roman"
        r.font.size = Pt(9)
        r.font.bold = True

    rows_q6 = [
        "1. Kỹ năng đọc, phân tích các thông số và thời điểm trên đồ thị dao động (x-t, v-t, a-t).",
        "2. Kỹ năng xác định pha dao động, pha ban đầu và độ lệch pha trên vòng tròn lượng giác.",
        "3. Kỹ năng phân biệt vị trí cực đại, cực tiểu và sự chuyển hóa giữa Động năng - Thế năng.",
        "4. Kỹ năng tư duy logic và tự tìm ra hướng giải khi đối mặt với một bài tập Vật lí mới."
    ]

    for idx, text in enumerate(rows_q6):
        row_cell = t_q6.cell(idx + 1, 0)
        row_cell.width = col_widths[0]
        set_cell_margins(row_cell, 80, 80, 80, 80)
        p = row_cell.paragraphs[0]
        r = p.add_run(text)
        r.font.name = "Times New Roman"
        r.font.size = Pt(9.5)
        
        for c_idx in range(1, 6):
            cell = t_q6.cell(idx + 1, c_idx)
            cell.width = col_widths[c_idx]
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            p_c = cell.paragraphs[0]
            p_c.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r_c = p_c.add_run("(  )")
            r_c.font.name = "Times New Roman"
            r_c.font.size = Pt(9)

    # Câu 7: Scale 1 - 5
    p_q7 = doc.add_paragraph()
    p_q7.paragraph_format.space_before = Pt(8)
    p_q7.paragraph_format.space_after = Pt(2)
    r_q7 = p_q7.add_run("Câu 7 (*). Đánh giá mức độ tự tin của bạn khi làm bài kiểm tra chuyên đề Dao động cơ học hiện nay so với trước khi dùng LC Edu:")
    r_q7.font.name = "Times New Roman"
    r_q7.font.size = Pt(11)
    r_q7.font.bold = True

    p_scale = doc.add_paragraph()
    p_scale.paragraph_format.left_indent = Inches(0.25)
    p_scale.paragraph_format.space_after = Pt(2)
    r_sc = p_scale.add_run("(Khá lo lắng)  [ 1 ]        [ 2 ]        [ 3 ]        [ 4 ]        [ 5 ]  (Rất tự tin, làm chủ tốt)")
    r_sc.font.name = "Times New Roman"
    r_sc.font.size = Pt(10.5)

    # =========================================================================
    # PHẦN 3: ĐÁNH GIÁ MỨC ĐỘ HỨNG THÚ VÀ GÓP Ý PHÁT TRIỂN HỆ THỐNG
    # =========================================================================
    p_sec3 = doc.add_paragraph()
    p_sec3.paragraph_format.space_before = Pt(12)
    p_sec3.paragraph_format.space_after = Pt(4)
    r_sec3 = p_sec3.add_run("PHẦN III. ĐÁNH GIÁ MỨC ĐỘ HỨNG THÚ VÀ GÓP Ý PHÁT TRIỂN HỆ THỐNG")
    r_sec3.font.name = "Times New Roman"
    r_sec3.font.size = Pt(12)
    r_sec3.font.bold = True
    r_sec3.font.color.rgb = PRIMARY_COLOR

    # Câu 8: Hứng thú
    p_q8 = doc.add_paragraph()
    p_q8.paragraph_format.space_before = Pt(4)
    p_q8.paragraph_format.space_after = Pt(2)
    r_q8 = p_q8.add_run("Câu 8 (*). Đánh giá tổng quát về mức độ hứng thú và cảm xúc của bạn đối với môn Vật lí sau thời gian trải nghiệm học tập cùng LC Edu:")
    r_q8.font.name = "Times New Roman"
    r_q8.font.size = Pt(11)
    r_q8.font.bold = True

    opts8 = [
        "A. Rất hứng thú và say mê, luôn mong chờ đến các tiết học có ứng dụng LC Edu.",
        "B. Hứng thú, cảm thấy giờ học sinh động và tiếp thu bài nhẹ nhàng hơn trước.",
        "C. Bình thường, mức độ hứng thú tương đương các môn học khác.",
        "D. Thấy chưa quen hoặc không tạo ra nhiều hứng thú."
    ]
    for opt in opts8:
        p_opt = doc.add_paragraph()
        p_opt.paragraph_format.left_indent = Inches(0.25)
        p_opt.paragraph_format.space_after = Pt(1.5)
        r_opt = p_opt.add_run(f"(  )  {opt}")
        r_opt.font.name = "Times New Roman"
        r_opt.font.size = Pt(10)

    # Câu 9: Nhu cầu mở rộng
    p_q9 = doc.add_paragraph()
    p_q9.paragraph_format.space_before = Pt(8)
    p_q9.paragraph_format.space_after = Pt(2)
    r_q9 = p_q9.add_run("Câu 9 (*). Bạn mong muốn hệ thống LC Edu tiếp tục phát triển thêm những tính năng hoặc chuyên đề nào trong thời gian tới? (Tích chọn các mục bạn thích):")
    r_q9.font.name = "Times New Roman"
    r_q9.font.size = Pt(11)
    r_q9.font.bold = True

    opts9 = [
        "Mở rộng phòng thí nghiệm ảo sang chuyên đề Sóng cơ và Sóng âm (giao thoa sóng, sóng dừng).",
        "Mô phỏng các hiện tượng Dao động tắt dần, Dao động cưỡng bức và Cộng hưởng cơ học.",
        "Bổ sung thêm nhiều bộ câu hỏi Quiz thi đấu trực tiếp theo từng bài học SGK mới.",
        "Tích hợp Trợ lý AI (LC AI Studio) để giải đáp thắc mắc và gợi ý phương pháp giải bài tập theo thời gian thực.",
        "Khác (Ghi rõ): ..................................................................................................................................."
    ]
    for opt in opts9:
        p_opt = doc.add_paragraph()
        p_opt.paragraph_format.left_indent = Inches(0.25)
        p_opt.paragraph_format.space_after = Pt(1.5)
        r_opt = p_opt.add_run(f"[  ]  {opt}")
        r_opt.font.name = "Times New Roman"
        r_opt.font.size = Pt(10)

    # Câu 10: Ý kiến đóng góp
    p_q10 = doc.add_paragraph()
    p_q10.paragraph_format.space_before = Pt(8)
    p_q10.paragraph_format.space_after = Pt(2)
    r_q10 = p_q10.add_run("Câu 10 (*). Bạn có nhận xét, cảm nghĩ hoặc lời góp ý nào gửi gắm đến nhóm chúng mình để tiếp tục nâng cấp hệ thống LC Edu ngày một xịn sò và hữu ích hơn không?")
    r_q10.font.name = "Times New Roman"
    r_q10.font.size = Pt(11)
    r_q10.font.bold = True

    p_note = doc.add_paragraph()
    p_note.paragraph_format.space_after = Pt(4)
    r_n = p_note.add_run("(Hãy chia sẻ thật lòng nhé, mọi góp ý của các bạn đều là động lực lớn để nhóm chúng mình hoàn thiện đề tài KHKT!)")
    r_n.font.name = "Times New Roman"
    r_n.font.size = Pt(9.5)
    r_n.font.italic = True

    for _ in range(3):
        p_line = doc.add_paragraph()
        p_line.paragraph_format.space_after = Pt(4)
        r_l = p_line.add_run("........................................................................................................................................................................................................")
        r_l.font.color.rgb = MUTED_COLOR

    # ---------------- FOOTER & LIÊN KẾT ONLINE ----------------
    p_foot = doc.add_paragraph()
    p_foot.paragraph_format.space_before = Pt(14)
    p_foot.paragraph_format.space_after = Pt(2)
    p_foot.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_f1 = p_foot.add_run("CHÂN THÀNH CẢM ƠN CÁC BẠN 11A4 ĐÃ ĐỒNG HÀNH VÀ HỖ TRỢ DỰ ÁN!\n")
    r_f1.font.name = "Times New Roman"
    r_f1.font.size = Pt(11)
    r_f1.font.bold = True
    r_f1.font.color.rgb = PRIMARY_COLOR
    
    r_f2 = p_foot.add_run("Link làm khảo sát trực tuyến trên Google Forms: https://docs.google.com/forms/d/e/1FAIpQLSeklTb4opUiUlcdSWsArPNAa9EyKfpf6iBYsn-SpZDDzUntLA/viewform")
    r_f2.font.name = "Times New Roman"
    r_f2.font.size = Pt(9.5)
    r_f2.font.italic = True

    # Lưu file
    output_path = "Phieu_Khao_Sat_LC_Edu_11A4.docx"
    doc.save(output_path)
    print(f"File Word da duoc tao thanh cong tai: {output_path}")

if __name__ == "__main__":
    build_survey_docx()
