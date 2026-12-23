# VéVề

[Trang đang chạy trên Vercel](https://tdatvemb.vercel.app/) · Tự triển khai khi đẩy lên main.

Lịch giá một chiều cho 1 người lớn từ TP. Hồ Chí Minh (SGN) đến Huế (HUI) và Đà Nẵng (DAD) trong tháng 1/2027. Mặc định ưu tiên ngày **11–31/01**. Hai hãng được theo dõi là Vietjet Air và Vietnam Airlines.

## Xem và chạy

Chạy `python3 dev.py` với Python 3.12, mở http://localhost:3000. Máy chủ chỉ cần thư viện chuẩn. Khi triển khai trên Vercel, import repo với cấu hình trong [vercel.json](vercel.json), không cần khóa API. Vercel phục vụ thư mục `public` và hàm `GET /api/fares`. Nhánh `fare-data` dành cho dữ liệu, tắt tự động deploy nhánh này.

Lịch gộp cả hai hãng và các nguồn vào cùng một ô ngày. Bộ lọc mặc định **Tất cả** hiển thị giá thực tế của hãng trong 60 phút (●), tổng tham khảo (◆) và dự đoán từ các ngày lân cận (≈). Bên ngoài lịch, ≈ cũng đánh dấu tổng ước tính hoặc giá cũ. Các mức đều theo VNĐ gồm thuế phí cơ bản. Ngày chọn có nền tím, sao chỉ ngày rẻ nhất. Chọn một ngày trên lịch để xem lịch sử và dự báo theo ngày mua cho cả hai hãng. Mặc định chọn từ hôm nay đến hết hôm trước ngày bay. Các nút 7, 14, 30, 60, 90 ngày tính cả hôm nay và tự giới hạn theo ngày bay.

Trường `outlook` của API chỉ dùng để hiển thị. Ngày thiếu giá dùng tối đa năm ngày cùng hãng và chặng, nội suy giữa hai ngày gần nhất và trọng số theo thứ, thời gian còn lại và khoảng cách tới Tết. Vùng mờ lấy phân vị 80 của sai số tuyệt đối khi ẩn từng ngày trong nhóm có ít nhất tám ngày. Đây là kiểm tra nội suy, không đo độ chính xác dự báo theo thời điểm mua. Ngoại suy sang Huế và dịp Tết có độ tin cậy thấp.

GitHub Actions lưu từng lần lấy giá trong `fares.sqlite` trên nhánh `fare-data` và xuất lịch sử cùng mô hình vào `archive.json`. Lần khởi tạo đọc tối đa 50 phiên bản kho để giữ lại các lần lấy giá trong ngày. Mô hình và cảnh báo không dùng giá nội suy làm quan sát thật. Tổng hãng không cộng thuế lần hai. Mức 610.000 ₫ trên BestPrice đã bị ảnh Vietjet phản bác cho SGN–HUI ngày 13 và 16/01. Khi thiếu giá tốt hơn, tạm coi mức từ ảnh là giá gốc để ước tính, có chú thích ngay trong chi tiết.

Nút Vietjet chính mở trang chủ để tìm trong phiên mới. Liên kết đi thẳng đến ngày bay có thể trả danh sách trống. Nút Vietnam Airlines gửi chặng và ngày tới khung đặt vé. Hãng có thể yêu cầu bạn chọn lại. Luôn xem tổng tiền, chỗ trống và điều kiện trước khi mua. Ứng dụng không thực hiện giao dịch.

## Đối chiếu tổng tiền và hạng vé

- [Biểu phí Vietjet](https://www.vietjetair.com/vi/pages/phi-va-le-phi-1578483039924) ghi phí dịch vụ hệ thống 215.000 ₫ và phân phối 50.000 ₫ trước VAT, phí hành khách 99.000 ₫ từ SGN và an ninh 18.181 ₫. Tính phí hệ thống một lần.
- [Phụ thu Vietnam Airlines](https://www.vietnamairlines.com/vn/vi/buy-tickets-other-products/fare-conditions/taxes-fee-charges-surcharges/vietnam-airlines-surcharges) là 450.000 ₫ đã gồm thuế. Thêm 100.000 ₫ phí hành khách từ SGN và 18.181 ₫ an ninh. Hai hãng hiện niêm yết phí hành khách khác nhau. Chưa tính phụ thu theo kênh, thời điểm và dịch vụ mua thêm.
- [Thuế nội địa](https://www.vietnamairlines.com/vn/vi/buy-tickets-other-products/fare-conditions/taxes-fee-charges-surcharges/passenger-service-charges-security-screening-service-charges-and-value-added-tax) tính theo ngày xuất vé. Mã dùng VAT 8% hết năm 2026, giả định 10% từ 01/01/2027. Chỉ tính trên giá gốc và phần dịch vụ chưa có VAT. Các biểu phí tra cứu ngày 23/12/2026 được lưu ở airfare/pricing.py. Kiểm tra lại nếu hãng cập nhật.
- Số tiền của Vietnam Airlines trong mẫu đối chiếu ngày 23/12/2026 khớp khi hạ phần VAT của giá vé về bội 1.000 ₫. Phép điều chỉnh này chỉ áp dụng để ước tính. Tổng hãng đã gồm thuế được giữ nguyên, không cộng thêm lần nữa.
- API giữ price và forecast theo giá gốc. Giá hãng được gắn verified chỉ khi đối chiếu đúng ngày, chặng, số hiệu, hãng khai thác và hạng ngoài thương gia. Nếu không ghép được giá gốc tương ứng thì hai trường này để trống. pricing.total là tổng theo loại nguồn, pricing.estimated đánh dấu tổng tạm tính. Giá lịch hãng chưa rõ chuyến hoặc hạng chỉ được hiển thị để tham khảo.
- Theo dõi trên web mặc định chỉ phát cảnh báo tổng tiền khi có báo giá của hãng dưới một giờ. Có thể bật báo cả giá ước tính. Các ngưỡng giá gốc đặt trước đó giữ nguyên loại giá. Trình duyệt lưu ngưỡng riêng theo tên miền.
- [Vietjet](https://www.vietjetair.com/vi/pages/dieu-kien-ve-1641466500765) có Eco, Deluxe và SkyBoss. [Vietnam Airlines](https://www.vietnamairlines.com/vn/vi/buy-tickets-other-products/fare-conditions/fare-types) có phổ thông và phổ thông đặc biệt tùy chuyến. Không liệt kê thương gia. Lịch tổng hợp chỉ có một giá tối thiểu mỗi hãng và ngày, không xác minh hạng đang mở bán. Bạn có thể điền tổng tiền từng hạng lấy từ hãng để so sánh riêng, dữ liệu này chỉ giữ trong bộ nhớ trang tối đa 15 phút.
- Gợi ý xếp theo chi phí có thuế, hành lý và tiền đi tiếp. Mặc định chọn đúng ngày và sân bay. Tùy chọn ±3 ngày vẫn giữ giới hạn kỳ đang xem. Nhập tiền xe để so cả hai sân bay khi về Huế. Nếu bằng tiền, ưu tiên gần ngày yêu cầu rồi đến Huế. Gói 20 kg Vietjet giả định mua kèm Eco với giá 200.000 ₫ trước VAT. Deluxe và SkyBoss đã gồm tối thiểu 20 kg. [Phổ thông Vietnam Airlines nội địa](https://www.vietnamairlines.com/vn/vi/travel-information/baggage/baggage-allowance-checked-baggage) thường có 23 kg. Không suy ra hành lý của chuyến liên danh. Khi mất nguồn, so sánh bản lưu trong ngày và tạm dừng khuyến nghị mua.

## Đối soát với hãng

[data/checks.json](data/checks.json) chứa các lần đọc trực tiếp Vietnam Airlines ngày 23/12/2026. Mỗi bản ghi chỉ dùng trong ngày, dưới 60 phút. Dữ liệu mới trên nhánh fare-data được ưu tiên. Bản ghi flight có mã chuyến và giờ bay. Các khóa của levels tương ứng thứ tự hạng trong public/planner.js, bắt đầu từ 0. Bản ghi calendar không cho biết hãng khai thác hay hạng vé, noEconomy cho biết không có vé phù hợp trong kết quả đã xem. Ứng dụng loại dữ liệu mâu thuẫn khi xếp hạng và gửi thông báo.

Tác vụ GitHub chạy [scripts/check_vn.py](scripts/check_vn.py) với Playwright và Chrome để đọc một số ngày đại diện và lịch xung quanh từ trang đặt vé Vietnam Airlines. Khi trang hãng không trả được kết quả, tác vụ giữ thời điểm cũ và tiếp tục lấy giá gốc BestPrice. Vietjet chỉ có giá ước tính nếu chưa được xác nhận. Lịch 15 phút của website dùng cho giá BestPrice, không phải chu kỳ kiểm tra từng hạng trên hãng. Việc thu thập không đăng nhập, không đặt chỗ và không xử lý thử thách bảo mật.

## Dự báo theo ngày mua

[Ví dụ SGN–Huế ngày 17/01/2027](https://tdatvemb.vercel.app/?dest=HUI&depart=2027-01-17&start=2026-12-24&end=2027-01-10#purchase) so sánh 18 ngày mua. Sau ngày bắt đầu, giao diện bỏ các ngày đã qua. Lịch sử nằm riêng và không tham gia chọn thời điểm mua. Ngày có giá thấp nhất được chọn sớm nhất khi đồng giá. Mức tiết kiệm so với hôm nay lấy giá thấp nhất của các hãng đang hiển thị.

`GET /api/fares?booking=1&dest=HUI&depart=2027-01-17&start=2026-12-24&end=2027-01-10` trả tổng VNĐ từng hãng theo từng ngày mua, gồm cả hai đầu khoảng. Bỏ start và end để dùng toàn bộ khoảng. Ngày đã qua hoặc trùng ngày khởi hành trả HTTP 400. Trình duyệt chọn cùng dữ liệu từ `outlook.items` để chuyển ngày tức thì. `total` là mức cơ sở tại `outlook.asOf`. `path[0]` là ngày kế tiếp. Khoản dự đoán không đi vào giá xác nhận hoặc cảnh báo.

`python3 -m scripts.booking_model` huấn luyện rừng ngẫu nhiên 32 cây riêng từng hãng. Mỗi nhãn là tỷ lệ giá giữa hai ngày quan sát cùng hãng, chặng và ngày khởi hành. Dùng giá thấp nhất theo ngày bay nên mã chuyến có thể đổi. Dữ liệu Traveloka 2025 chỉ góp biến động tương đối. Dữ liệu BestPrice dùng biểu phí cố định khi huấn luyện, điều chỉnh phần thuế tại ngày mua khi dự báo nếu biết giá gốc. Đầu vào có số ngày còn lại, ngày trong tuần, vị trí giá trong lịch chặng đó, biến động 1/7/14/30 ngày nếu có, khoảng cách đến lễ và Tết. Không có dữ liệu trực tiếp về nhu cầu, chỗ trống hay khuyến mãi.

Mỗi lần kiểm thử dùng tối đa ba ngày khởi điểm nối tiếp. Chỉ học từ cặp có ngày kết thúc trước cả nhóm. Dùng các dự báo đã có kết quả trước giai đoạn kiểm thử cuối để tối ưu trọng số giữa rừng và giữ giá theo sai số bình phương tương đối. Nhóm sau dùng để đo sai số. Vùng mờ theo phân vị 80 của sai số tuyệt đối chia cho giá ban đầu, chỉ dùng nhóm kỳ hạn có ít nhất 30 cặp và 5 ngày khởi hành. Đây là khoảng so sánh trên mẫu cũ, không phải xác suất bảo đảm. Chưa kiểm định trên dịp Tết 2027.

Bảng `fare_snapshots` giữ departure_date, observed_at, airline, flight_number, origin, destination, fare_class, total_price, days_before_departure, source và estimated. Không gán hạng khi nguồn không nêu. Chỉ đưa giá trực tiếp đã kiểm tra và giá BestPrice quy đổi hợp lệ vào bảng. Bảng gốc quotes và checks vẫn giữ nguyên toàn bộ lịch sử.

## Thu thập và tiền xử lý

- [BestPrice đi Huế](https://www.bestprice.vn/ve-may-bay/ho-chi-minh-di-hue) và [BestPrice đi Đà Nẵng](https://www.bestprice.vn/ve-may-bay/ho-chi-minh-di-da-nang) cung cấp lịch giá cơ bản. Hàm thu thập gọi lịch công khai cho 4 cặp chặng và hãng, lấy trường price_last. Đây là nguồn tổng hợp có thể thay đổi định dạng hoặc cập nhật trễ. Thời gian hiển thị là lúc kiểm tra nguồn. Không bảo đảm giá còn bán.
- Kiểm tra ngày, chặng, hành khách, số hiệu và hãng. Loại giá thiếu hoặc sai định dạng. Tách chuyến Pacific Airlines (BL) mang mã VN và chỉ hiện khi bật tùy chọn. Không suy ra hết chỗ khi thiếu dữ liệu. Loại ngày đã qua và ngày hiện tại theo giờ Việt Nam.
- Màn hình lấy dữ liệu khi mở, kiểm tra lại sau mỗi 15 phút, có bộ nhớ đệm. Khi cập nhật thất bại, dùng bản lưu theo hãng và ghi chú trạng thái. Giá trực tuyến không nhất thiết trùng với lần chốt dữ liệu nền.
- [GitHub Actions](.github/workflows/track.yml) cập nhật kho dữ liệu 4 lần mỗi ngày trong tháng 12 và tháng 1, bỏ qua thu thập từ 31/01/2027. Lịch dự kiến theo giờ Việt Nam là 01:17, 07:17, 13:17 và 19:17. SQLite giữ tất cả lượt thu thập. Khi huấn luyện, mỗi ngày lấy lần cuối thành công theo hãng và chặng. Khi nguồn gặp sự cố toàn bộ, giữ kho cũ. Máy chủ đọc archive.json của nhánh fare-data ở repo công khai datn19/tdatvemb, dự phòng bằng data/. Đặt USE_ARCHIVE=1 để đọc nhánh này khi chạy local.
- Theo dõi ngưỡng trong ứng dụng dùng localStorage và thông báo khi trang đang mở. Nút Google Flights dẫn tới tìm kiếm cụ thể. Để nhận email, đăng nhập và bật [Theo dõi giá](https://www.google.com/travel/flights/saves?hl=vi&gl=VN&curr=VND) trên tài khoản của bạn. Hai cơ chế tách biệt.

## Kiểm thử bổ sung cho đáy giá gốc 7 ngày

Mục tiêu là mức thấp nhất trong các lần ghi nhận **từ hôm nay đến 7 ngày sau**, tối đa tới ngày trước lúc bay, cho cùng chặng, hãng và ngày khởi hành. Số hiệu chuyến có thể thay đổi. Không suy ra đáy trong cả vòng đời bán vé.

Mô hình ban đầu dùng [dữ liệu Traveloka chặng SGN–DAD của AirScience](https://github.com/AnhThy3447/AirScience_DS108/tree/c9f30c260324df1f1f6a8179f27281980d30002f) tháng 4–5/2025 do nhóm nghiên cứu thu thập. Khi huấn luyện, tải CSV gốc theo phiên bản cố định, kiểm tra checksum rồi lưu riêng trong .cache. Repo này chỉ chứa mô hình và kết quả tổng hợp của thí nghiệm lịch sử. Có 11.782 báo giá hợp lệ trong 33 ngày, tạo được 674 mẫu đủ chuỗi. Không trộn trực tiếp mức giá tiền của Traveloka với giá cơ bản BestPrice. Việc chuyển tỷ lệ giảm giữa các nguồn vẫn có thể gây sai lệch.

Mỗi đặc trưng chỉ sử dụng thông tin đã có tại thời điểm tư vấn. Các đặc trưng gồm hãng, chặng, số ngày còn lại, cuối tuần, giá tương đối so với các ngày khác, giá của hãng còn lại, thay đổi so với hôm trước và đáy gần nhất. Bỏ mẫu thiếu bất kỳ quan sát ngày nào trong cửa sổ nhãn.

- Random Forest và Extra Trees học đồng thời tỷ lệ tiết kiệm đến đáy, biến cố giảm ít nhất 5%, biến động ngày kế tiếp và thời gian đến đáy khi giảm mạnh.
- Rừng phân vị lấy phân phối thực nghiệm ở các lá của 64 cây Random Forest. Dùng trung vị của tỷ lệ tiết kiệm để ước lượng đáy, kèm khoảng phân vị 10–90%. Giá hiển thị làm tròn đến 1.000 đồng. Ngày đáy nếu giảm mạnh là trung bình có điều kiện, không phải ngày chắc chắn sẽ có ưu đãi.
- Quy tắc đợi một ngày áp dụng khi còn trên 3 ngày, giá không thuộc 20% rẻ nhất của hãng, mức giảm kỳ vọng từ 3,5%, xác suất giảm từ 5% đạt ít nhất 35% và dự báo giá ngày mai tăng dưới 1%. Đây là các ngưỡng thực nghiệm. Ngoài phạm vi ngày của tập huấn luyện, giao diện cảnh báo khi gợi ý theo dõi.
- Hệ thống huấn luyện lại khi chạy cập nhật. Các nhãn tháng 1/2027 chỉ được dùng khi đủ thời gian quan sát. Trước đó, kết quả Huế là suy rộng từ Đà Nẵng. Cận Tết 2027 và giá gốc khác nguồn có thể gây sai số lớn.

## Kiểm thử theo thời gian

Mỗi ngày kiểm thử, huấn luyện lại với các mẫu có cửa sổ nhãn kết thúc **trước** ngày đó, bắt đầu khi đủ 70 mẫu. Đánh giá trên 378 tình huống thuộc 20 ngày từ 20/04 đến 09/05/2025, cùng chặng SGN–DAD. Các cửa sổ có thể chồng lấp nên số tình huống không tương đương số thí nghiệm độc lập. Kết quả là kiểm thử phát triển, chưa có tập xác nhận độc lập tháng 1/2027.

| Ước lượng đáy | MAE (₫) | RMSE (₫) | Brier giảm ≥5% | Tiết kiệm bình quân so với mua ngay (₫) |
|---|---:|---:|---:|---:|
| Rừng phân vị | 79.179 | 143.974 | 0,2308 | 6.381 |
| Random Forest | 82.129 | 137.951 | 0,2308 | 6.381 |
| Extra Trees | 84.821 | 141.266 | 0,2453 | 6.310 |
| Giá hiện tại | 75.474 | 166.482 | 0,2804 | 0 |

MAE là sai số tuyệt đối trung bình. RMSE phạt lỗi lớn nặng hơn. Brier đo sai số bình phương xác suất. Cả ba càng thấp càng tốt. Giữ giá hiện tại thắng về MAE. Rừng phân vị giảm RMSE và bao phủ 80,7% số đáy bằng khoảng phân vị 10–90%. Chính sách dùng Random Forest đề xuất đợi 121/378 lần, giả định sau đó mua vào ngày kế tiếp. Giá mua cao hơn đáy biết trước trung bình 69.094₫. Xem đánh giá mới trong trang Mô hình. Không dùng kết quả này làm cam kết lợi nhuận hay độ chính xác cho chặng Huế.

## Tái lập

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r scripts/requirements.txt
.venv/bin/python -m unittest discover -s tests -v
.venv/bin/python -m scripts.update --offline
.venv/bin/python -m scripts.update
python3 -m scripts.watch
node --test tests/*.test.js
```

Tùy chọn --offline giữ lịch đã lưu, vẫn tải bộ dữ liệu lịch sử ở lần huấn luyện đầu tiên. Thêm --skip-training để chỉ tạo bản lưu từ mô hình có sẵn. Lệnh watch ưu tiên API tại https://tdatvemb.vercel.app/api/fares, so sánh giá 11–31/01 với lần kiểm tra trước và ghi trạng thái cục bộ trong .cache/monitor.json. Không lưu thông tin đăng nhập. Khi chạy trong môi trường CI, lệnh update --archive đường_dẫn đọc và cập nhật kho JSON chứa lịch sử và mô hình.

## Nghiên cứu

[IATA về Dynamic Offers](https://www.iata.org/en/programs/airline-distribution/retailing/dynamic-offers/) mô tả định giá theo thị trường và cách kết hợp dịch vụ. [Bài nghiên cứu về quản trị hạng đặt chỗ](https://doi.org/10.1287/trsc.33.2.192) trình bày quyết định về mức giá và thời điểm đóng hạng vé. [Etzioni và cộng sự](https://doi.org/10.1145/956750.956767) nghiên cứu quyết định mua hay trì hoãn từ chuỗi giá. [Google Flights](https://blog.google/products-and-platforms/products/travel/google-flights-find-deals/) hướng dẫn theo dõi giá khi đã đăng nhập. Các cơ chế này giải thích vì sao giá biến động. Không có quyền truy cập thuật toán nội bộ, số ghế trống hay lịch khuyến mãi riêng của hai hãng.

Phông chữ Be Vietnam Pro được phân phối theo [SIL OFL](public/fonts/OFL.txt).


## Đối chiếu Google Flights khi có khóa

Vercel đọc biến bí mật SERPAPI_KEY trên máy chủ. Mặc định không gọi dịch vụ. Nếu chủ dự án cấu hình khóa và triển khai lại, nút kiểm tra từng ngày gọi GET /api/fares?dest=HUI&depart=2027-01-15 qua [SerpApi Google Flights](https://serpapi.com/google-flights-api). Nút công khai nên người truy cập có thể dùng hạn mức. Hãy đặt giới hạn chi tiêu tại nhà cung cấp trước khi bật. Truy vấn giới hạn ở 2 chặng, 11–31/01, chỉ một người lớn, phổ thông bay thẳng. Dữ liệu trả về được lọc chuyến, ngày và tiền tệ, loại mã liên danh nhận biết được. Google Flights là báo giá bên thứ ba và không thể bảo đảm hãng khai thác hay giá thanh toán cuối. Kết quả chỉ dùng đối chiếu, không đặt cờ verified và không gửi cảnh báo. Không đưa khóa vào Git, mã trình duyệt hoặc URL công khai.
