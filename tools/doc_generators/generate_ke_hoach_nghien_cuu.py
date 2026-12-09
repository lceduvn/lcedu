import os
import zipfile
from xml.sax.saxutils import escape

OUTPUT_PATH = r"d:\Project\WebSite\LCEdu\docs\Phụ lục\KẾ HOẠCH NGHIÊN CỨU - LCEDU.docx"

CONTENT_TYPES_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>"""

RELS_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>"""

DOC_RELS_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
</Relationships>"""

STYLES_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>
        <w:sz w:val="26"/>
        <w:szCs w:val="26"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr>
        <w:spacing w:after="120" w:line="360" w:lineRule="auto"/>
      </w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:qFormat/>
  </w:style>
</w:styles>"""

FOOTER_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p>
    <w:pPr>
      <w:jc w:val="right"/>
    </w:pPr>
    <w:r>
      <w:rPr>
        <w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>
        <w:sz w:val="24"/>
        <w:szCs w:val="24"/>
      </w:rPr>
      <w:fldChar w:fldCharType="begin"/>
    </w:r>
    <w:r>
      <w:instrText xml:space="preserve"> PAGE </w:instrText>
    </w:r>
    <w:r>
      <w:fldChar w:fldCharType="separate"/>
    </w:r>
    <w:r>
      <w:rPr>
        <w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>
        <w:sz w:val="24"/>
        <w:szCs w:val="24"/>
      </w:rPr>
      <w:t>1</w:t>
    </w:r>
    <w:r>
      <w:fldChar w:fldCharType="end"/>
    </w:r>
  </w:p>
</w:ftr>"""


def make_run(text, bold=False, italic=False, underline=False, size=26):
    rpr = [
        '<w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>',
        f'<w:sz w:val="{size}"/>',
        f'<w:szCs w:val="{size}"/>',
    ]
    if bold:
        rpr.append("<w:b/>")
    if italic:
        rpr.append("<w:i/>")
    if underline:
        rpr.append('<w:u w:val="single"/>')
    return f'<w:r><w:rPr>{"".join(rpr)}</w:rPr><w:t xml:space="preserve">{escape(text)}</w:t></w:r>'


def make_para(runs, align="both", indent_first=0, indent_left=0, space_before=0, space_after=100):
    ppr = [
        f'<w:spacing w:before="{space_before}" w:after="{space_after}" w:line="360" w:lineRule="auto"/>',
        f'<w:jc w:val="{align}"/>',
    ]
    if indent_first or indent_left:
        ind_attrs = []
        if indent_left:
            ind_attrs.append(f'w:left="{indent_left}"')
        if indent_first:
            ind_attrs.append(f'w:firstLine="{indent_first}"')
        ppr.append(f'<w:ind {" ".join(ind_attrs)}/>')
    return f'<w:p><w:pPr>{"".join(ppr)}</w:pPr>{"".join(runs)}</w:p>'


def build_document():
    paras = []

    # Title
    paras.append(make_para([make_run("KẾ HOẠCH NGHIÊN CỨU", bold=True, size=28)], align="center", space_after=60))
    paras.append(make_para([make_run("(Kèm theo Tờ khai dành cho học sinh (1A))", italic=True, size=26)], align="center", space_after=180))

    # A. Lí do chọn đề tài
    paras.append(make_para([make_run("A. Lí do chọn đề tài:", bold=True)], align="left", indent_first=567, space_before=60, space_after=80))
    paras.append(make_para([make_run(
        "Bước vào kỷ nguyên vươn mình của dân tộc, giáo dục phổ thông đứng trước đòi hỏi cấp thiết phải đổi mới căn bản phương thức dạy và học để kiến tạo thế hệ nhân lực làm chủ khoa học công nghệ. Trong Chương trình Giáo dục phổ thông 2018 môn Vật lí lớp 11, chuyên đề Dao động cơ học giữ vai trò nền tảng nhưng lại có tính trừu tượng cao. Bản chất của dao động điều hòa gắn liền với sự biến thiên tuần hoàn theo thời gian của li độ, vận tốc, gia tốc và sự chuyển hóa liên tục giữa động năng và thế năng."
    )], indent_first=567))
    paras.append(make_para([make_run(
        "Thực tế học tập tại Trường THPT Lộc An cho thấy nhiều học sinh lớp 11A4 vẫn giải bài tập Dao động cơ học theo thói quen ghi nhớ máy móc công thức giải nhanh để ráp số, dẫn đến lúng túng khi gặp các bài toán đồ thị x-t, v-t, a-t, bài toán bảo toàn cơ năng hay lò xo treo thẳng đứng. Các công cụ mô phỏng hiện có như PhET, GeoGebra hay Physlets thường mang tính rời rạc, chưa gắn kết trực tiếp với hệ thống bài tập và chưa có cơ chế tương tác hai chiều theo thời gian thực."
    )], indent_first=567))
    paras.append(make_para([
        make_run("Xuất phát từ nhu cầu thực tiễn đó, nhóm nghiên cứu tiến hành nghiên cứu đề tài "),
        make_run("“Khai thác mô phỏng số trên hệ thống LCEdu nhằm phát triển năng lực giải bài tập Dao động cơ học cho học sinh lớp 11A4 Trường THPT Lộc An”", bold=True, italic=True),
        make_run(" nhằm trả lời các câu hỏi về thực trạng, rào cản nhận thức của học sinh, thiết kế phân hệ mô phỏng số tương tác hai chiều trên WebApp LCEdu và kiểm chứng hiệu quả sư phạm của quy trình khai thác mô phỏng số trong dạy học Vật lí."),
    ], indent_first=567))

    # B. Giả thuyết, câu hỏi, mục tiêu, kết quả mong đợi
    paras.append(make_para([make_run(
        "B. Phát biểu giả thuyết khoa học, câu hỏi nghiên cứu, mục tiêu kĩ thuật, kết quả mong đợi. Chúng được dựa trên lí do đã mô tả ở trên như thế nào?",
        bold=True
    )], align="left", indent_first=567, space_before=100, space_after=80))

    # 1. Giả thuyết khoa học
    paras.append(make_para([make_run("1. Giả thuyết khoa học", bold=True)], align="left", indent_first=567, space_after=60))
    paras.append(make_para([make_run(
        "Nếu thiết kế và khai thác phân hệ mô phỏng số tương tác thời gian thực trên nền tảng WebApp LCEdu (sử dụng thuật toán tích phân Velocity-Verlet bảo toàn năng lượng, hệ tọa độ Canvas động, cơ chế kéo thả chuột và đồng bộ hai chiều giữa mô hình vật lí và đồ thị) kết hợp với quy trình sư phạm 4 bước chuẩn hóa, thì sẽ giúp học sinh lớp 11A4 Trường THPT Lộc An giảm tải nhận thức, hiểu sâu bản chất vật lí, khắc phục thói quen học vẹt công thức và nâng cao rõ rệt năng lực giải bài tập Dao động cơ học cũng như hứng thú học tập."
    )], indent_first=567))

    # 2. Câu hỏi nghiên cứu
    paras.append(make_para([make_run("2. Câu hỏi nghiên cứu", bold=True)], align="left", indent_first=567, space_after=60))
    paras.append(make_para([make_run("Khi nghiên cứu đề tài này, nhóm nghiên cứu đặt ra các câu hỏi sau:")], indent_first=567))
    questions = [
        "1. Thực trạng nhận thức, kỹ năng và những rào cản nhận thức lớn nhất mà học sinh lớp 11A4 Trường THPT Lộc An gặp phải khi giải các dạng bài tập Dao động cơ học là gì?",
        "2. Phân hệ mô phỏng số tương tác trên nền tảng LCEdu cần được thiết kế với kiến trúc công nghệ, mô hình toán học và các tính năng tương tác hai chiều nào để hỗ trợ học sinh hiệu quả?",
        "3. Quy trình sư phạm tích hợp mô phỏng số LCEdu vào hoạt động giải bài tập Dao động cơ học cần được xây dựng theo những bước cụ thể nào để phát huy tối đa năng lực tự học của học sinh?",
        "4. Việc khai thác mô phỏng số LCEdu theo quy trình đề xuất có thực sự tạo ra sự chuyển biến vượt trội về kết quả học tập và mức độ hứng thú của học sinh lớp 11A4 so với phương pháp truyền thống không?"
    ]
    for q in questions:
        paras.append(make_para([make_run(q)], indent_first=567))

    # 3. Mục tiêu kĩ thuật
    paras.append(make_para([make_run("3. Mục tiêu kĩ thuật", bold=True)], align="left", indent_first=567, space_after=60))
    tech_goals = [
        "- Khai thác các dữ liệu thứ cấp, nghiên cứu cơ sở lý luận về trực quan hóa tri thức, lý thuyết tải nhận thức (Cognitive Load Theory) và phương pháp mô hình hóa trong dạy học Vật lí.",
        "- Sử dụng hiệu quả phiếu điều tra (An-két) để khảo sát thực trạng nhận thức, rào cản và nhu cầu sử dụng mô phỏng số của học sinh khối 11 và lớp 11A4 Trường THPT Lộc An.",
        "- Lập trình, phát triển và tối ưu hóa phân hệ mô phỏng số tương tác thời gian thực trên nền tảng WebApp LCEdu (thuật toán Velocity-Verlet, Canvas động, đồng bộ đồ thị x-t, v-t, a-t và năng lượng) tương thích đa thiết bị.",
        "- Xây dựng hệ thống bài tập thực nghiệm đa dạng (đồ thị, bảo toàn cơ năng, con lắc lò xo treo thẳng đứng) và quy trình sư phạm 4 bước.",
        "- Thu thập và xử lý dữ liệu điểm kiểm tra Pre-test và Post-test bằng các đại lượng thống kê toán học sư phạm (điểm trung bình cộng, phương sai, độ lệch chuẩn, hệ số biến thiên, kiểm định t-Student)."
    ]
    for g in tech_goals:
        paras.append(make_para([make_run(g)], indent_first=567))

    # 4. Kết quả mong đợi
    paras.append(make_para([make_run("4. Kết quả mong đợi", bold=True)], align="left", indent_first=567, space_after=60))
    expected = [
        "- Xác định rõ thực trạng, các rào cản nhận thức và lỗi sai phổ biến của học sinh lớp 11A4 khi giải bài tập Dao động cơ học.",
        "- Hoàn thiện phân hệ mô phỏng số Dao động cơ học trên hệ thống LCEdu hoạt động ổn định, trực quan, chính xác về mặt vật lí.",
        "- Đề xuất được quy trình 4 bước khai thác mô phỏng số hiệu quả trong giải bài tập Vật lí THPT.",
        "- Chứng minh được qua thực nghiệm sư phạm (Pre-test và Post-test) rằng việc sử dụng mô phỏng số LCEdu giúp nâng cao điểm số, năng lực giải bài tập và hứng thú học tập của học sinh lớp 11A4."
    ]
    for e in expected:
        paras.append(make_para([make_run(e)], indent_first=567))

    # C. Mô tả chi tiết Phương pháp nghiên cứu và các Kết luận
    paras.append(make_para([make_run("C. Mô tả chi tiết Phương pháp nghiên cứu và các Kết luận", bold=True)], align="left", indent_first=567, space_before=100, space_after=80))

    paras.append(make_para([make_run("a. Phương pháp nghiên cứu thứ cấp:", bold=True, underline=True)], align="left", indent_first=567, space_after=60))
    paras.append(make_para([make_run(
        "Nghiên cứu cấu trúc nội dung, chuẩn kiến thức, kỹ năng và yêu cầu cần đạt của mạch nội dung Dao động trong Chương trình GDPT 2018 môn Vật lí (Thông tư 32/2018/TT-BGDĐT). Tổng quan các công trình nghiên cứu trong nước và quốc tế về ứng dụng thí nghiệm ảo (PhET Interactive Simulations, GeoGebra, Physlets), lý thuyết tải nhận thức (Sweller, 2011) và cơ sở toán học của thuật toán mô phỏng cơ học cổ điển."
    )], indent_first=567))

    paras.append(make_para([make_run("b. Phương pháp nghiên cứu sơ cấp", bold=True, underline=True)], align="left", indent_first=567, space_after=60))

    paras.append(make_para([make_run("b1. Phương pháp nghiên cứu định tính:", bold=True, underline=True)], align="left", indent_first=567, space_after=40))
    paras.append(make_para([
        make_run("b1.1. Phương pháp quan sát:", underline=True),
        make_run(" Trước và trong quá trình thực nghiệm, nhóm nghiên cứu tiến hành quan sát thái độ học tập, cách tiếp cận bài toán và những lúng túng thường gặp của học sinh lớp 11A4 khi giải bài tập Dao động cơ học.")
    ], indent_first=567))
    paras.append(make_para([
        make_run("b1.2. Phương pháp phỏng vấn sâu:", bold=True),
    ], align="left", indent_first=567, space_after=20))
    for step in [
        "Bước 1: Thiết kế nội dung trao đổi, phỏng vấn giáo viên Vật lí và học sinh lớp 11A4.",
        "Bước 2: Tiến hành phỏng vấn để làm rõ nguyên nhân dẫn đến lỗi sai khi đọc đồ thị và áp dụng công thức.",
        "Bước 3: Tổng hợp ý kiến, phân tích định tính.",
        "Bước 4: Thảo luận, tham vấn giáo viên hướng dẫn để hoàn thiện quy trình sư phạm và tính năng mô phỏng."
    ]:
        paras.append(make_para([make_run(step)], indent_first=567))

    paras.append(make_para([make_run("b2. Phương pháp nghiên cứu định lượng", bold=True, underline=True)], align="left", indent_first=567, space_after=40))
    paras.append(make_para([make_run("b2.1 Phương pháp điều tra xã hội học:", bold=True)], align="left", indent_first=567, space_after=20))
    for step in [
        "Bước 1: Thiết kế phiếu điều tra (An-két) khảo sát thực trạng và nhu cầu học tập.",
        "Bước 2: Tiến hành khảo sát diện rộng trên 66 học sinh khối 11 và 35 học sinh lớp 11A4 Trường THPT Lộc An.",
        "Bước 3: Thống kê tỷ lệ phần trăm các rào cản nhận thức và mức độ mong muốn sử dụng mô phỏng ảo.",
        "Bước 4: Phân tích số liệu khảo sát làm cơ sở thiết kế công cụ LCEdu."
    ]:
        paras.append(make_para([make_run(step)], indent_first=567))

    paras.append(make_para([make_run("b2.2 Phương pháp thực nghiệm:", bold=True)], align="left", indent_first=567, space_after=20))
    for step in [
        "Bước 1: Chọn mẫu thực nghiệm sư phạm theo mô hình kiểm tra trước và sau tác động (Pre-test và Post-test) tại lớp 11A4 (sĩ số 35 học sinh).",
        "Bước 2: Tổ chức kiểm tra đánh giá ban đầu (Pre-test) khi học theo phương pháp truyền thống.",
        "Bước 3: Triển khai dạy học và giải bài tập Dao động cơ học có sự hỗ trợ trực tiếp của phân hệ mô phỏng số LCEdu theo quy trình 4 bước.",
        "Bước 4: Tổ chức kiểm tra đánh giá sau tác động (Post-test) và khảo sát mức độ hứng thú.",
        "Bước 5: Xử lý dữ liệu điểm kiểm tra ẩn danh bằng các đại lượng thống kê toán học sư phạm.",
        "Bước 6: So sánh, đối chiếu kết quả trước và sau thực nghiệm để rút ra kết luận khoa học."
    ]:
        paras.append(make_para([make_run(step)], indent_first=567))

    # 2. Rủi ro và an toàn
    paras.append(make_para([make_run("2. Rủi ro và an toàn", bold=True)], align="left", indent_first=567, space_before=60, space_after=40))
    for r in [
        "+ Về hạ tầng mạng: Do LCEdu được triển khai dưới dạng ứng dụng web đám mây, nếu đường truyền Internet tại trường học gặp sự cố gián đoạn, quá trình nạp tài nguyên ban đầu có thể bị chậm.",
        "+ Về phạm vi nghiên cứu: Phòng thí nghiệm mô phỏng hiện mới tập trung ở chuyên đề Dao động cơ học và quy mô thực nghiệm mới triển khai trên 01 lớp (N = 35).",
        "+ Về phương pháp sư phạm: Mô phỏng số là công cụ hỗ trợ tư duy trực quan, không thể thay thế hoàn toàn việc rèn luyện kỹ năng tính toán đại số và biến đổi công thức trên giấy; cần yêu cầu học sinh trình bày lời giải chi tiết song song với thao tác mô phỏng."
    ]:
        paras.append(make_para([make_run(r)], indent_first=567))

    # 3. Phân tích dữ liệu
    paras.append(make_para([make_run("3. Phân tích dữ liệu", bold=True)], align="left", indent_first=567, space_before=60, space_after=40))
    for d in [
        "+ Xử lý dữ liệu khảo sát (N = 66, N = 65) và dữ liệu điểm kiểm tra Pre-test, Post-test (N = 35) bằng các đại lượng thống kê: Điểm trung bình cộng (X̄), Phương sai (S²), Độ lệch chuẩn (S), Hệ số biến thiên (V%) và kiểm định t-Student.",
        "+ Biểu đồ hóa kết quả khảo sát và phân bố điểm số trước – sau thực nghiệm để đánh giá trực quan và rút ra kết luận khách quan."
    ]:
        paras.append(make_para([make_run(d)], indent_first=567))

    # D. Tài liệu tham khảo
    paras.append(make_para([make_run("D. Tài liệu tham khảo:", bold=True)], align="left", indent_first=567, space_before=100, space_after=60))
    refs = [
        "1. Bộ Giáo dục và Đào tạo (2018), Chương trình giáo dục phổ thông 2018 – Môn Vật lí (Ban hành kèm theo Thông tư số 32/2018/TT-BGDĐT ngày 26/12/2018).",
        "2. Nguyễn Văn Khánh (Tổng Chủ biên) và cộng sự (2023), Sách giáo khoa Vật lí 11 (Bộ sách Cánh diều), NXB Giáo dục Việt Nam.",
        "3. Phạm Nguyễn Thành Vinh (Chủ biên) và cộng sự (2023), Sách giáo khoa Vật lí 11 (Bộ sách Chân trời sáng tạo), NXB Giáo dục Việt Nam.",
        "4. Vũ Văn Hùng (Tổng Chủ biên) và cộng sự (2023), Sách giáo khoa Vật lí 11 (Bộ sách Kết nối tri thức với cuộc sống), NXB Giáo dục Việt Nam.",
        "5. Sweller, J. (2011), “Cognitive Load Theory”, Psychology of Learning and Motivation, Vol. 55, pp. 37–76.",
        "6. Wieman, C. E., Adams, W. K., & Perkins, K. K. (2008), “PhET: Simulations that enhance learning”, Science, 322(5902), 682–683."
    ]
    for ref in refs:
        paras.append(make_para([make_run(ref)], indent_first=567))

    document_xml = f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    {"".join(paras)}
    <w:sectPr>
      <w:footerReference w:type="default" r:id="rId2"/>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1701" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>"""

    os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
    with zipfile.ZipFile(OUTPUT_PATH, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", CONTENT_TYPES_XML)
        z.writestr("_rels/.rels", RELS_XML)
        z.writestr("word/_rels/document.xml.rels", DOC_RELS_XML)
        z.writestr("word/styles.xml", STYLES_XML)
        z.writestr("word/footer1.xml", FOOTER_XML)
        z.writestr("word/document.xml", document_xml)

    print("Generated:", OUTPUT_PATH)


if __name__ == "__main__":
    build_document()
