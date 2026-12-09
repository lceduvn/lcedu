"""Generate PHỤ LỤC 3_11A4.docx following BÁO CÁO.docx content and Phụ lục 4 layout."""
import os
import docx
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn, nsdecls

OUTPUT_PATH = r"d:\Project\WebSite\LCEdu\docs\Phụ lục\PHỤ LỤC 3_11A4.docx"

FONT_NAME = "Times New Roman"
COLOR_BLUE = RGBColor(0x00, 0x56, 0xA6)
COLOR_RED = RGBColor(0xC0, 0x00, 0x00)
COLOR_GREEN = RGBColor(0x00, 0x70, 0x3C)
COLOR_DARK = RGBColor(0x00, 0x00, 0x00)
COLOR_GRAY = RGBColor(0x44, 0x44, 0x44)


def set_run_font(run, size=13, bold=False, italic=False, color=COLOR_DARK):
    run.font.name = FONT_NAME
    run._element.rPr.rFonts.set(qn("w:eastAsia"), FONT_NAME)
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    run.font.color.rgb = color


def add_para(doc, text="", align=WD_ALIGN_PARAGRAPH.JUSTIFY, size=13, bold=False,
             italic=False, color=COLOR_DARK, space_before=0, space_after=4,
             line_spacing=1.35, first_line_indent=0):
    p = doc.add_paragraph()
    p.alignment = align
    pf = p.paragraph_format
    pf.space_before = Pt(space_before)
    pf.space_after = Pt(space_after)
    pf.line_spacing = line_spacing
    if first_line_indent:
        pf.first_line_indent = Cm(first_line_indent)
    if text:
        r = p.add_run(text)
        set_run_font(r, size=size, bold=bold, italic=italic, color=color)
    return p


def add_page_borders(section):
    sectPr = section._sectPr
    pgBorders = parse_xml(
        f'<w:pgBorders {nsdecls("w")} w:offsetFrom="page">'
        '<w:top w:val="double" w:sz="12" w:space="24" w:color="000000"/>'
        '<w:bottom w:val="double" w:sz="12" w:space="24" w:color="000000"/>'
        '<w:left w:val="double" w:sz="12" w:space="24" w:color="000000"/>'
        '<w:right w:val="double" w:sz="12" w:space="24" w:color="000000"/>'
        '</w:pgBorders>'
    )
    sectPr.append(pgBorders)


def add_page_number_footer(section):
    footer = section.footer
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run()
    set_run_font(r, size=12)
    fldChar1 = parse_xml(r'<w:fldChar %s w:fldCharType="begin"/>' % nsdecls("w"))
    instrText = parse_xml(r'<w:instrText %s xml:space="preserve"> PAGE </w:instrText>' % nsdecls("w"))
    fldChar2 = parse_xml(r'<w:fldChar %s w:fldCharType="separate"/>' % nsdecls("w"))
    fldChar3 = parse_xml(r'<w:fldChar %s w:fldCharType="end"/>' % nsdecls("w"))
    r._r.append(fldChar1)
    r._r.append(instrText)
    r._r.append(fldChar2)
    r._r.append(fldChar3)


def set_cell_shading(cell, fill_hex):
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shading)


def style_table(table, headers, rows, col_widths=None):
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = "Table Grid"
    hdr_cells = table.rows[0].cells
    for idx, text in enumerate(headers):
        hdr_cells[idx].text = ""
        p = hdr_cells[idx].paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(2)
        r = p.add_run(text)
        set_run_font(r, size=12, bold=True, color=COLOR_DARK)
        set_cell_shading(hdr_cells[idx], "D9E2F3")
        hdr_cells[idx].vertical_alignment = WD_ALIGN_VERTICAL.CENTER

    for r_idx, row_data in enumerate(rows):
        row_cells = table.add_row().cells
        for c_idx, val in enumerate(row_data):
            row_cells[c_idx].text = ""
            p = row_cells[c_idx].paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if c_idx > 0 else WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.space_before = Pt(2)
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.line_spacing = 1.15
            r = p.add_run(val)
            set_run_font(r, size=12, bold=(r_idx == len(rows) - 1 and "Sau thực nghiệm" in str(row_data[0])))
            row_cells[c_idx].vertical_alignment = WD_ALIGN_VERTICAL.CENTER

    if col_widths:
        for row in table.rows:
            for idx, w in enumerate(col_widths):
                row.cells[idx].width = Cm(w)


def build_document():
    doc = Document()

    # Section 1: Cover page with border
    sec0 = doc.sections[0]
    sec0.page_width = Cm(21.0)
    sec0.page_height = Cm(29.7)
    sec0.left_margin = Cm(3.0)
    sec0.right_margin = Cm(2.0)
    sec0.top_margin = Cm(2.0)
    sec0.bottom_margin = Cm(2.0)
    add_page_borders(sec0)

    # Cover header
    add_para(doc, "SỞ GIÁO DỤC VÀ ĐÀO TẠO TỈNH LÂM ĐỒNG",
             align=WD_ALIGN_PARAGRAPH.CENTER, size=14, bold=True, space_before=6, space_after=2)
    add_para(doc, "____________________________",
             align=WD_ALIGN_PARAGRAPH.CENTER, size=12, space_after=12)

    # Project code box
    code_tbl = doc.add_table(rows=1, cols=1)
    code_tbl.alignment = WD_TABLE_ALIGNMENT.RIGHT
    code_tbl.style = "Table Grid"
    cell = code_tbl.rows[0].cells[0]
    cell.width = Cm(4.2)
    p_code = cell.paragraphs[0]
    p_code.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_code.paragraph_format.space_before = Pt(4)
    p_code.paragraph_format.space_after = Pt(18)
    r_code = p_code.add_run("MÃ DỰ ÁN\n")
    set_run_font(r_code, size=11, bold=True)

    add_para(doc, "CUỘC THI “KHOA HỌC KỸ THUẬT DÀNH CHO HỌC SINH\nTHPT TỈNH LÂM ĐỒNG”",
             align=WD_ALIGN_PARAGRAPH.CENTER, size=15, bold=True, color=COLOR_BLUE,
             space_before=36, space_after=10)
    add_para(doc, "Năm học 2026 – 2027",
             align=WD_ALIGN_PARAGRAPH.CENTER, size=14, bold=True, color=COLOR_RED, space_after=36)

    add_para(doc, "TÊN ĐỀ TÀI",
             align=WD_ALIGN_PARAGRAPH.CENTER, size=15, bold=True, color=COLOR_BLUE, space_after=14)
    add_para(
        doc,
        "KHAI THÁC MÔ PHỎNG SỐ TRÊN HỆ THỐNG LCEDU\n"
        "NHẰM PHÁT TRIỂN NĂNG LỰC GIẢI BÀI TẬP\n"
        "DAO ĐỘNG CƠ HỌC CHO HỌC SINH LỚP 11A4",
        align=WD_ALIGN_PARAGRAPH.CENTER, size=15, bold=True, color=COLOR_GREEN, space_after=10,
        line_spacing=1.35
    )
    add_para(doc, "(Nghiên cứu trường hợp học sinh lớp 11A4 tại một trường THPT\ntrên địa bàn tỉnh Lâm Đồng)",
             align=WD_ALIGN_PARAGRAPH.CENTER, size=13, bold=True, italic=True, color=COLOR_GREEN, space_after=24)

    add_para(doc, "Lĩnh vực dự thi: Công nghệ thông tin",
             align=WD_ALIGN_PARAGRAPH.CENTER, size=13, bold=True, space_after=90)

    add_para(doc, "Lâm Đồng, tháng 12/2026",
             align=WD_ALIGN_PARAGRAPH.CENTER, size=14, bold=True, color=COLOR_RED, space_after=0)

    # Section 2: Main body (no page border, with page number)
    sec1 = doc.add_section()
    sec1.page_width = Cm(21.0)
    sec1.page_height = Cm(29.7)
    sec1.left_margin = Cm(3.0)
    sec1.right_margin = Cm(2.0)
    sec1.top_margin = Cm(2.0)
    sec1.bottom_margin = Cm(2.0)
    sec1.footer.is_linked_to_previous = False
    add_page_number_footer(sec1)

    # MỤC LỤC
    add_para(doc, "MỤC LỤC", align=WD_ALIGN_PARAGRAPH.CENTER, size=15, bold=True,
             color=COLOR_BLUE, space_before=0, space_after=10)
    toc_items = [
        ("A. MỞ ĐẦU", True, 0),
        ("1. Tính cấp thiết của đề tài", False, 0.5),
        ("2. Mục tiêu nghiên cứu", False, 0.5),
        ("3. Nhiệm vụ và câu hỏi nghiên cứu", False, 0.5),
        ("4. Phương pháp nghiên cứu", False, 0.5),
        ("5. Khách thể nghiên cứu", False, 0.5),
        ("6. Kế hoạch nghiên cứu", False, 0.5),
        ("7. Phạm vi giới hạn của đề tài", False, 0.5),
        ("8. Tính mới và ý nghĩa thực tiễn của đề tài", False, 0.5),
        ("9. Bố cục của đề tài", False, 0.5),
        ("B. NỘI DUNG BÁO CÁO", True, 0),
        ("CHƯƠNG I. LỊCH SỬ NGHIÊN CỨU VÀ CƠ SỞ LÝ LUẬN", True, 0.3),
        ("1. Lịch sử nghiên cứu", False, 0.8),
        ("2. Cơ sở lý luận", False, 0.8),
        ("CHƯƠNG II. THIẾT KẾ NGHIÊN CỨU VÀ XÂY DỰNG HỆ THỐNG", True, 0.3),
        ("1. Kiến trúc công nghệ và các phân hệ trên nền tảng LCEDU", False, 0.8),
        ("2. Cơ chế tác động và quy trình sư phạm 4 bước", False, 0.8),
        ("3. Thiết kế thực nghiệm và thang đo đánh giá", False, 0.8),
        ("CHƯƠNG III. KẾT QUẢ NGHIÊN CỨU", True, 0.3),
        ("I. Nghiên cứu thực trạng trước thực nghiệm", False, 0.8),
        ("II. Kết quả thực nghiệm sư phạm và khảo sát phản hồi", False, 0.8),
        ("CHƯƠNG IV. KẾT LUẬN VÀ KIẾN NGHỊ", True, 0.3),
        ("I. Kết luận, tồn tại hạn chế và hướng phát triển", False, 0.8),
        ("II. Kiến nghị", False, 0.8),
        ("TÀI LIỆU THAM KHẢO", True, 0),
        ("DANH MỤC NHỮNG TỪ VIẾT TẮT", True, 0),
    ]
    for title, is_b, indent in toc_items:
        p = add_para(doc, title, align=WD_ALIGN_PARAGRAPH.LEFT, size=12, bold=is_b,
                     space_after=2, line_spacing=1.15)
        if indent:
            p.paragraph_format.left_indent = Cm(indent)

    doc.add_page_break()

    # A. MỞ ĐẦU
    add_para(doc, "A. MỞ ĐẦU", align=WD_ALIGN_PARAGRAPH.CENTER, size=14, bold=True, space_after=6)

    add_para(doc, "1. Tính cấp thiết của đề tài", size=13, bold=True, space_before=4, space_after=3)
    add_para(
        doc,
        "Trong Chương trình Giáo dục phổ thông 2018 môn Vật lí lớp 11, chuyên đề Dao động cơ học giữ vai trò nền tảng nhưng lại có tính trừu tượng cao. Bản chất của dao động điều hòa gắn liền với sự biến thiên tuần hoàn theo thời gian, mối liên hệ hình chiếu với chuyển động tròn đều cùng hệ thống đồ thị đa tầng (li độ, vận tốc, gia tốc, động năng và thế năng). Khi chỉ tiếp cận qua các hình vẽ tĩnh trên sách giáo khoa hoặc bảng đen, học sinh rất khó hình dung trọn vẹn sự đồng bộ về pha cũng như quy luật chuyển hóa năng lượng liên tục của vật dao động.",
        first_line_indent=1.0
    )
    add_para(
        doc,
        "Thực tế học tập cho thấy nhiều học sinh lớp 11A4 vẫn giải bài tập Dao động cơ học theo thói quen ghi nhớ máy móc công thức giải nhanh để ráp số, dẫn đến lúng túng khi gặp các bài toán đọc hiểu đồ thị hoặc biện luận sự thay đổi thông số hệ dao động. Trong khi đó, các công cụ thí nghiệm ảo hiện có trên thế giới như PhET hay GeoGebra chủ yếu sử dụng giao diện tiếng Anh, chưa liên kết linh hoạt hai chiều trực tiếp giữa hệ công thức chương trình phổ thông Việt Nam với chuyển động thực tế, đồng thời tách rời khỏi hoạt động luyện tập và kiểm tra đánh giá trên lớp.",
        first_line_indent=1.0
    )
    add_para(
        doc,
        "Xuất phát từ nhu cầu thực tiễn đó, nhóm nghiên cứu đã vận dụng kiến thức Vật lí và Tin học để lập trình nền tảng WebApp LCEDU tích hợp phòng thí nghiệm mô phỏng tương tác hai chiều, kho tài liệu số, đấu trí Quiz trực tuyến và cổng khảo thí. Vì vậy, chúng em tiến hành nghiên cứu đề tài “Khai thác mô phỏng số trên hệ thống LCEDU nhằm phát triển năng lực giải bài tập Dao động cơ học cho học sinh lớp 11A4”.",
        first_line_indent=1.0
    )

    add_para(doc, "2. Mục tiêu nghiên cứu", size=13, bold=True, space_before=4, space_after=3)
    add_para(doc, "- Thiết kế và hoàn thiện phân hệ mô phỏng số tương tác thời gian thực chuyên sâu về Dao động cơ học trên nền tảng web LCEDU (tương thích đa thiết bị, không cần cài đặt phần mềm phụ trợ).", first_line_indent=0.5)
    add_para(doc, "- Xây dựng quy trình sư phạm 4 bước chuẩn hóa trong việc khai thác mô phỏng số hỗ trợ học sinh giải các dạng bài tập dao động cơ học theo định hướng phát triển năng lực của Chương trình GDPT 2018.", first_line_indent=0.5)
    add_para(doc, "- Triển khai thực nghiệm sư phạm tại lớp 11A4 (N = 35) để kiểm chứng tính khả thi, hiệu quả thực tế và xác lập cơ sở khoa học cho việc nhân rộng mô hình.", first_line_indent=0.5)

    add_para(doc, "3. Nhiệm vụ và câu hỏi nghiên cứu", size=13, bold=True, space_before=4, space_after=3)
    add_para(doc, "Đề tài tập trung giải quyết 4 câu hỏi và nhiệm vụ trọng tâm:", first_line_indent=1.0)
    add_para(doc, "- Câu hỏi 1: Thực trạng nhận thức, kỹ năng và những rào cản lớn nhất mà học sinh lớp 11A4 gặp phải khi giải bài tập Dao động cơ học là gì?", first_line_indent=0.5)
    add_para(doc, "- Câu hỏi 2: Phân hệ mô phỏng số trên LCEDU cần được thiết kế với kiến trúc công nghệ, mô hình toán học và tính năng tương tác hai chiều nào để hỗ trợ học sinh giải toán hiệu quả?", first_line_indent=0.5)
    add_para(doc, "- Câu hỏi 3: Quy trình sư phạm tích hợp mô phỏng số LCEDU vào hoạt động giải bài tập cần được xây dựng theo những bước nào để phát huy năng lực tự học và mô hình hóa?", first_line_indent=0.5)
    add_para(doc, "- Câu hỏi 4: Việc khai thác mô phỏng số LCEDU theo quy trình đề xuất có tạo ra sự chuyển biến vượt trội về kết quả học tập và hứng thú của học sinh so với phương pháp truyền thống hay không?", first_line_indent=0.5)

    add_para(doc, "4. Phương pháp nghiên cứu", size=13, bold=True, space_before=4, space_after=3)
    add_para(doc, "- Phương pháp nghiên cứu lý thuyết: Phân tích chuẩn kiến thức, kỹ năng mạch Dao động trong Chương trình GDPT 2018 môn Vật lí (Thông tư 32/2018/TT-BGDĐT); tổng quan Lý thuyết tải nhận thức (Cognitive Load Theory) và các nghiên cứu về thí nghiệm ảo (PhET, GeoGebra); xây dựng giải thuật tích phân Velocity-Verlet bảo toàn cơ năng.", first_line_indent=0.5)
    add_para(doc, "- Phương pháp điều tra – thu thập dữ liệu: Sử dụng phiếu An-két ẩn danh trước thực nghiệm (N = 66 học sinh khối 11, trong đó 65 phiếu hợp lệ ở phần rào cản) và phiếu khảo sát phản hồi sau thực nghiệm (N = 35 học sinh lớp 11A4).", first_line_indent=0.5)
    add_para(doc, "- Phương pháp thực nghiệm sư phạm: Thiết kế thực nghiệm kiểm tra trước và sau tác động (Pre-test và Post-test) trên cùng nhóm đối tượng lớp 11A4 (N = 35); xử lý số liệu ẩn danh bằng các tham số thống kê: Điểm trung bình (X̄), Độ lệch chuẩn (S), Trung vị, kiểm định t-Student ghép cặp (paired t-test) và độ lớn hiệu ứng Cohen's d.", first_line_indent=0.5)

    add_para(doc, "5. Khách thể nghiên cứu", size=13, bold=True, space_before=4, space_after=3)
    add_para(doc, "Học sinh khối 11 tại một trường THPT trên địa bàn tỉnh Lâm Đồng: khảo sát thực trạng ban đầu trên 66 học sinh khối 11; triển khai thực nghiệm sư phạm và khảo sát sau thực nghiệm trên 35 học sinh lớp 11A4.", first_line_indent=1.0)

    add_para(doc, "6. Kế hoạch nghiên cứu", size=13, bold=True, space_before=4, space_after=3)
    plan_tbl = doc.add_table(rows=1, cols=3)
    style_table(
        plan_tbl,
        ["Giai đoạn", "Thời gian", "Nội dung công việc trọng tâm"],
        [
            ["Giai đoạn 1", "01/2026 – 04/2026", "Khảo sát thực trạng dạy học chuyên đề Dao động cơ học, tổng quan tài liệu và xây dựng cơ sở lý luận."],
            ["Giai đoạn 2", "05/2026 – 09/2026", "Thiết kế kiến trúc phần mềm, lập trình mô phỏng số LCEDU (3 hệ dao động), tích hợp Tài liệu LaTeX, Quiz LC, Cổng Khảo thí và hoàn thiện Quy trình sư phạm 4 bước."],
            ["Giai đoạn 3", "09/2026 – 11/2026", "Triển khai thực nghiệm sư phạm tại lớp 11A4 (N = 35), thu thập Pre-test, Post-test, khảo sát phản hồi và phân tích số liệu."],
        ],
        col_widths=[3.0, 4.0, 9.0]
    )

    add_para(doc, "7. Phạm vi giới hạn của đề tài", size=13, bold=True, space_before=6, space_after=3)
    add_para(doc, "- Phạm vi thời gian: Từ tháng 01/2026 đến tháng 11/2026.", first_line_indent=0.5)
    add_para(doc, "- Phạm vi nội dung và không gian: Chuyên đề Dao động cơ học (Vật lí 11, Chương trình GDPT 2018), thực nghiệm tại lớp 11A4 ở một trường THPT trên địa bàn tỉnh Lâm Đồng.", first_line_indent=0.5)

    add_para(doc, "8. Tính mới và ý nghĩa thực tiễn của đề tài", size=13, bold=True, space_before=4, space_after=3)
    add_para(doc, "- Tính mới: (1) Kiến trúc đồ họa động “3 trong 1” đồng bộ thời gian thực giữa chuyển động cơ học thực tế, vòng tròn lượng giác đồng pha và đồ thị động 5 chế độ; (2) Cơ chế tương tác hai chiều từ công thức (Bidirectional Parameter Tuning) cho phép thay đổi trực tiếp đại lượng trên công thức để cập nhật ngược trạng thái dao động; (3) Công nghệ Web đa nền tảng React 19 / TypeScript hoạt động mượt mà ở 60 FPS.", first_line_indent=0.5)
    add_para(doc, "- Ý nghĩa thực tiễn: Giúp học sinh lớp 11A4 khắc phục lỗi sai về dấu, đồ thị và công thức độc lập thời gian; nâng cao kết quả kiểm tra và hứng thú học tập môn Vật lí.", first_line_indent=0.5)

    add_para(doc, "9. Bố cục của đề tài", size=13, bold=True, space_before=4, space_after=3)
    add_para(doc, "Báo cáo gồm hai phần chính: Phần A. Mở đầu; Phần B. Nội dung báo cáo (gồm 4 chương), Tài liệu tham khảo và Danh mục từ viết tắt.", first_line_indent=1.0)

    # B. NỘI DUNG BÁO CÁO
    add_para(doc, "B. NỘI DUNG BÁO CÁO", align=WD_ALIGN_PARAGRAPH.CENTER, size=14, bold=True, space_before=8, space_after=6)

    # CHƯƠNG I
    add_para(doc, "CHƯƠNG I. LỊCH SỬ NGHIÊN CỨU VÀ CƠ SỞ LÝ LUẬN", align=WD_ALIGN_PARAGRAPH.CENTER, size=13, bold=True, space_after=4)
    add_para(doc, "1. Lịch sử nghiên cứu", size=13, bold=True, space_after=3)
    add_para(
        doc,
        "Nhiều công trình trong và ngoài nước (như Wieman et al., 2008 với hệ thống PhET Interactive Simulations, hay GeoGebra, Physlets) đã chứng minh vai trò của thí nghiệm ảo trong việc trực quan hóa hiện tượng vật lí. Tuy nhiên, các nền tảng quốc tế chủ yếu dùng tiếng Anh, chỉ hỗ trợ tương tác một chiều (chỉnh thông số đầu vào để xem đồ thị) và chưa gắn kết đồng bộ với hệ thống bài tập, kiểm tra đánh giá theo Chương trình GDPT 2018 của Việt Nam.",
        first_line_indent=1.0
    )
    add_para(doc, "2. Cơ sở lý luận", size=13, bold=True, space_before=4, space_after=3)
    add_para(
        doc,
        "Theo Lý thuyết tải nhận thức (Cognitive Load Theory – Sweller, 2011), trí nhớ làm việc của học sinh có dung lượng hữu hạn. Khi học sinh phải đồng thời tưởng tượng chuyển động, biến đổi đại số và vẽ đồ thị, tải nhận thức ngoại lai tăng cao gây quá tải. Mô phỏng số LCEDU tự động hóa các phép tính trung gian và liên kết đa biểu diễn (Multi-representation Mapping), giúp giải phóng dung lượng trí nhớ để học sinh tập trung vào bản chất vật lí.",
        first_line_indent=1.0
    )

    # CHƯƠNG II
    add_para(doc, "CHƯƠNG II. THIẾT KẾ NGHIÊN CỨU VÀ XÂY DỰNG HỆ THỐNG", align=WD_ALIGN_PARAGRAPH.CENTER, size=13, bold=True, space_before=8, space_after=4)
    add_para(doc, "1. Kiến trúc công nghệ và các phân hệ trên nền tảng LCEDU", size=13, bold=True, space_after=3)
    add_para(
        doc,
        "Hệ thống LCEDU được phát triển bằng React 19, TypeScript, Tailwind CSS v4 và đồ họa Three.js / Canvas đạt tốc độ 60 FPS trên mọi trình duyệt web hiện đại. Nền tảng gồm 5 phân hệ liên thông:",
        first_line_indent=1.0
    )
    add_para(doc, "- Phân hệ Thí nghiệm mô phỏng trực quan: Tái hiện 3 hệ dao động trọng tâm (Con lắc lò xo nằm ngang, Con lắc lò xo thẳng đứng thể hiện độ dãn tĩnh Δl₀, Con lắc đơn dao động góc bé) sử dụng thuật toán tích phân Velocity-Verlet bảo toàn cơ năng. Tích hợp cơ chế điều chỉnh thông số hai chiều từ công thức (v, A, v_max, a_max, W, W_đ, W_t) tự động giải ngược theo hệ thức độc lập thời gian A² = x² + (v/ω)².", first_line_indent=0.5)
    add_para(doc, "- Hệ thống Tài liệu & Lý thuyết: Bài giảng số bố cục A4 chuẩn mực, hiển thị công thức LaTeX sắc nét và liên kết trực tiếp bài tập củng cố.", first_line_indent=0.5)
    add_para(doc, "- Hệ thống Ôn luyện & Kiểm tra: Đấu trí Quiz LC trực tuyến qua mã PIN 6 chữ số theo thời gian thực và Cổng Khảo thí hỗ trợ đề ma trận 3 phần (4 lựa chọn, Đúng/Sai, Trả lời ngắn).", first_line_indent=0.5)
    add_para(doc, "- Bảng tin Status LC: Không gian trao đổi học thuật hỗ trợ LaTeX, gắn thẻ và theo dõi tiến độ.", first_line_indent=0.5)
    add_para(doc, "- Phân hệ Lớp học (Teacher Hub & Admin Hub): Giao bài giảng, tổ chức Quiz LC và theo dõi Ma Trận Lớp theo thời gian thực.", first_line_indent=0.5)

    add_para(doc, "2. Cơ chế tác động và quy trình sư phạm 4 bước", size=13, bold=True, space_before=4, space_after=3)
    add_para(
        doc,
        "Mô phỏng số tác động qua 4 cơ chế: (1) Trực quan hóa vector vận tốc và lực kéo về; (2) Liên kết đa biểu diễn 3 tầng (vật thực – vòng tròn lượng giác – đồ thị sóng sin và năng lượng); (3) Tương tác kéo - thả trực tiếp vật nặng; (4) Giảm tải nhận thức thừa. Từ đó, nhóm chuẩn hóa Quy trình sư phạm 4 bước:",
        first_line_indent=1.0
    )
    add_para(doc, "- Bước 1 (Xem thí nghiệm): Học sinh thao tác thanh trượt, bật/tắt vector và quan sát đồ thị thời gian thực để hình thành biểu tượng trực quan.", first_line_indent=0.5)
    add_para(doc, "- Bước 2 (Đọc lí thuyết): Đối chiếu hiện tượng vừa quan sát với định nghĩa, công thức LaTeX trên phân hệ Tài liệu.", first_line_indent=0.5)
    add_para(doc, "- Bước 3 (Làm QUIZ trên lớp): Tham gia Đấu trí Quiz LC qua mã PIN 6 chữ số để phản xạ nhanh với câu hỏi bản chất và đọc đồ thị.", first_line_indent=0.5)
    add_para(doc, "- Bước 4 (Làm bài ôn và kiểm tra ở nhà): Tự luyện trên Cổng Khảo thí và quay lại mô phỏng kiểm nghiệm những câu chưa vững.", first_line_indent=0.5)

    add_para(doc, "3. Thiết kế thực nghiệm và thang đo đánh giá", size=13, bold=True, space_before=4, space_after=3)
    add_para(
        doc,
        "Thực nghiệm được tiến hành trên lớp 11A4 (N = 35) theo mô hình đối chứng trước – sau (Pre-test và Post-test). Kết quả được phân tích bằng thống kê mô tả, phân bố phổ điểm 4 mức (Giỏi 8,0–10; Khá 6,5–7,9; Trung bình 5,0–6,4; Yếu/Kém < 5,0), kiểm định t-Student ghép cặp và độ lớn hiệu ứng Cohen's d, kết hợp phiếu khảo sát mức độ hứng thú thang 4 mức.",
        first_line_indent=1.0
    )

    # CHƯƠNG III
    add_para(doc, "CHƯƠNG III. KẾT QUẢ NGHIÊN CỨU", align=WD_ALIGN_PARAGRAPH.CENTER, size=13, bold=True, space_before=8, space_after=4)
    add_para(doc, "I. Nghiên cứu thực trạng trước thực nghiệm", size=13, bold=True, space_after=3)
    add_para(
        doc,
        "Khảo sát trước thực nghiệm trên 66 học sinh khối 11 cho thấy tỷ lệ lớn học sinh gặp tình trạng quá tải nhận thức: 57,6% (38/66) bị “ngợp” trước lượng công thức và định luật; 10,6% (7/66) áp lực vì kiến thức trừu tượng; 9,1% (6/66) chỉ học thuộc công thức mẫu để ráp số. Khi giải bài tập Dao động cơ học (N = 65), 33,8% (22/65) bối rối trước bài toán biến đổi nhiều đại lượng và 12,3% (8/65) chưa hình dung rõ dao động điều hòa. Các lỗi sai phổ biến nhất gồm nhầm lẫn dấu (+)/(-) của li độ, vận tốc, gia tốc (41,5%), lúng túng khi khai thác đồ thị (38,5%) và quá tải công thức độc lập thời gian (35,4%). Về nhu cầu hỗ trợ, 55,4% (36/65) đề xuất sử dụng thí nghiệm mô phỏng ảo trực quan và 55,4% (36/65) mong muốn được hướng dẫn từng bước “giải mã” đồ thị.",
        first_line_indent=1.0
    )

    add_para(doc, "II. Kết quả thực nghiệm sư phạm và khảo sát phản hồi", size=13, bold=True, space_before=4, space_after=3)
    add_para(doc, "1. Phổ điểm trước và sau thực nghiệm tại lớp 11A4 (N = 35)", size=13, bold=True, italic=True, space_after=3)

    t1 = doc.add_table(rows=1, cols=6)
    style_table(
        t1,
        ["Giai đoạn đánh giá", "Sĩ số (N)", "Điểm TB (X̄)", "Độ lệch chuẩn (S)", "Trung vị", "Thấp nhất – Cao nhất"],
        [
            ["Trước thực nghiệm (Pre-test)", "35", "6,83", "1,52", "7,30", "3,8 – 9,0"],
            ["Sau thực nghiệm (Post-test)", "35", "7,33", "1,77", "8,00", "2,7 – 10,0"],
        ],
        col_widths=[4.5, 1.8, 2.3, 2.6, 2.0, 2.8]
    )
    add_para(doc, "Bảng 1: Tham số thống kê mô tả điểm kiểm tra trước và sau thực nghiệm tại lớp 11A4 (N = 35).",
             align=WD_ALIGN_PARAGRAPH.CENTER, size=11, italic=True, space_before=2, space_after=6)

    t2 = doc.add_table(rows=1, cols=5)
    style_table(
        t2,
        ["Giai đoạn đánh giá", "Giỏi (8,0 – 10)", "Khá (6,5 – 7,9)", "Trung bình (5,0 – 6,4)", "Yếu / Kém (< 5,0)"],
        [
            ["Trước thực nghiệm (Pre-test)", "11 HS (31,4%)", "13 HS (37,1%)", "5 HS (14,3%)", "6 HS (17,1%)"],
            ["Sau thực nghiệm (Post-test)", "18 HS (51,4%)", "6 HS (17,1%)", "7 HS (20,0%)", "4 HS (11,4%)"],
        ],
        col_widths=[4.4, 2.9, 2.9, 3.0, 2.8]
    )
    add_para(doc, "Bảng 2: Phân bố phổ điểm theo mức xếp loại trước và sau thực nghiệm tại lớp 11A4 (N = 35).",
             align=WD_ALIGN_PARAGRAPH.CENTER, size=11, italic=True, space_before=2, space_after=4)

    add_para(
        doc,
        "Số liệu cho thấy điểm trung bình của lớp 11A4 tăng từ 6,83 lên 7,33 (mức tăng trung bình ghép cặp +0,51 điểm; độ lệch chuẩn hiệu số S_d = 1,29; kiểm định t-Student ghép cặp t = 2,32 với df = 34, p < 0,05; độ lớn hiệu ứng Cohen's d = 0,39). Phổ điểm dịch chuyển tích cực: tỉ lệ học sinh đạt mức Giỏi tăng từ 31,4% lên 51,4% (+20,0 điểm phần trăm), tỉ lệ Yếu/Kém giảm từ 17,1% xuống 11,4%, với 22/35 học sinh (62,9%) cải thiện điểm số sau thực nghiệm.",
        first_line_indent=1.0
    )

    add_para(doc, "2. Kết quả khảo sát phản hồi sau thực nghiệm (N = 35)", size=13, bold=True, italic=True, space_before=3, space_after=3)
    add_para(doc, "- Mức độ “Rất hứng thú và say mê”: 27 học sinh (77,1%).", first_line_indent=0.5)
    add_para(doc, "- Mức độ “Hứng thú, tích cực”: 6 học sinh (17,1%).", first_line_indent=0.5)
    add_para(doc, "- Mức độ “Bình thường”: 2 học sinh (5,7%).", first_line_indent=0.5)
    add_para(doc, "- Mức độ “Không hứng thú / Thấy phức tạp”: 0 học sinh (0,0%).", first_line_indent=0.5)
    add_para(doc, "Đặc biệt, 88,57% (31/35) học sinh khẳng định nhờ mô phỏng trực quan trên LCEDU, các em đã hiểu rõ bản chất biến thiên động năng – thế năng với chu kỳ T/2 và không còn sợ các bài toán đọc đồ thị li độ – thời gian.", first_line_indent=1.0)

    # CHƯƠNG IV
    add_para(doc, "CHƯƠNG IV. KẾT LUẬN VÀ KIẾN NGHỊ", align=WD_ALIGN_PARAGRAPH.CENTER, size=13, bold=True, space_before=8, space_after=4)
    add_para(doc, "I. Kết luận, tồn tại hạn chế và hướng phát triển", size=13, bold=True, space_after=3)
    add_para(
        doc,
        "Đề tài đã xây dựng thành công phân hệ mô phỏng số Dao động cơ học trên nền tảng LCEDU cùng quy trình sư phạm 4 bước, góp phần nâng cao năng lực giải bài tập và hứng thú học tập Vật lí cho học sinh lớp 11A4 (điểm trung bình tăng có ý nghĩa thống kê với p < 0,05, tỷ lệ Giỏi tăng 20,0%). Tuy nhiên, hệ thống vẫn phụ thuộc kết nối Internet, mới tập trung ở chuyên đề Dao động cơ học và quy mô thực nghiệm còn nhỏ (N = 35). Trong thời gian tới, nhóm sẽ mở rộng sang các chuyên đề Sóng cơ, Dao động điện, tích hợp trợ lý AI phân tích đồ thị (LC AI Studio) và hỗ trợ chế độ ngoại tuyến (PWA).",
        first_line_indent=1.0
    )

    add_para(doc, "II. Kiến nghị", size=13, bold=True, space_before=4, space_after=3)
    add_para(doc, "- Đối với nhà trường và tổ chuyên môn: Tạo điều kiện về hạ tầng mạng và thiết bị trình chiếu để giáo viên linh hoạt tích hợp mô phỏng số LCEDU vào các tiết bài tập Vật lí.", first_line_indent=0.5)
    add_para(doc, "- Đối với giáo viên: Kết hợp hài hòa giữa mô phỏng trực quan và rèn luyện kỹ năng biến đổi đại số trên giấy, yêu cầu học sinh dự đoán hiện tượng trước khi kiểm chứng.", first_line_indent=0.5)
    add_para(doc, "- Đối với học sinh: Chủ động thực hiện đầy đủ quy trình 4 bước, tận dụng tính năng tương tác hai chiều để hiểu sâu bản chất công thức.", first_line_indent=0.5)

    # TÀI LIỆU THAM KHẢO
    add_para(doc, "TÀI LIỆU THAM KHẢO", align=WD_ALIGN_PARAGRAPH.CENTER, size=13, bold=True, space_before=8, space_after=4)
    refs = [
        "1. Bộ Giáo dục và Đào tạo (2018), Chương trình giáo dục phổ thông 2018 – Môn Vật lí (Ban hành kèm theo Thông tư số 32/2018/TT-BGDĐT ngày 26/12/2018).",
        "2. Nguyễn Văn Khánh (Tổng Chủ biên) và cộng sự (2023), Sách giáo khoa Vật lí 11 (Bộ sách Cánh diều), NXB Giáo dục Việt Nam.",
        "3. Phạm Nguyễn Thành Vinh (Chủ biên) và cộng sự (2023), Sách giáo khoa Vật lí 11 (Bộ sách Chân trời sáng tạo), NXB Giáo dục Việt Nam.",
        "4. Vũ Văn Hùng (Tổng Chủ biên) và cộng sự (2023), Sách giáo khoa Vật lí 11 (Bộ sách Kết nối tri thức với cuộc sống), NXB Giáo dục Việt Nam.",
        "5. Sweller, J. (2011), “Cognitive Load Theory”, Psychology of Learning and Motivation, Vol. 55, pp. 37–76.",
        "6. Wieman, C. E., Adams, W. K., & Perkins, K. K. (2008), “PhET: Simulations that enhance learning”, Science, 322(5902), 682–683.",
    ]
    for ref in refs:
        add_para(doc, ref, size=12, space_after=2, line_spacing=1.2, first_line_indent=0.5)

    # DANH MỤC NHỮNG TỪ VIẾT TẮT
    add_para(doc, "DANH MỤC NHỮNG TỪ VIẾT TẮT", align=WD_ALIGN_PARAGRAPH.CENTER, size=13, bold=True, space_before=8, space_after=4)
    abbr_tbl = doc.add_table(rows=1, cols=3)
    style_table(
        abbr_tbl,
        ["STT", "VIẾT TẮT", "VIẾT ĐẦY ĐỦ"],
        [
            ["1", "THPT", "Trung học Phổ thông"],
            ["2", "GDPT", "Giáo dục Phổ thông"],
            ["3", "HS", "Học sinh"],
            ["4", "FPS", "Khung hình trên giây (Frames Per Second)"],
            ["5", "PWA", "Ứng dụng web tiến bộ (Progressive Web App)"],
        ],
        col_widths=[1.8, 3.5, 10.7]
    )

    os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
    doc.save(OUTPUT_PATH)
    print(f"Saved: {OUTPUT_PATH}")


if __name__ == "__main__":
    build_document()
