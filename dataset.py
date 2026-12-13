"""Deterministic synthetic ticket snapshot. See ticketlens/engine.js for JS parity."""
import csv
import json
from pathlib import Path
from datetime import date,timedelta

ROOT=Path(__file__).parent
CONFIG={
    "Network":["Wi-Fi mất kết nối","Mạng LAN chập chờn","VPN không kết nối","Internet quá chậm","WiFi văn phòng lỗi","VPN connection failed","Cannot connect to wifi","Network is slow","Không vào được mạng Wi-Fi","Internet connection lost"],
    "Hardware":["Máy in hết mực","Bàn phím hỏng","Laptop không sạc pin","Màn hình bị sọc","Chuột không hoạt động","Printer paper jam","Screen flickers","Keyboard not working","Máy in không nhận lệnh","Laptop screen is blank"],
    "Access":["Quên mật khẩu","Tài khoản bị khóa","Không có quyền thư mục","Không đăng nhập được","Yêu cầu cấp quyền","Account locked","Password reset request","Access denied","Không thể đăng nhập tài khoản","Folder access blocked"],
    "Software":["Excel bị treo","Windows lỗi cập nhật","Ứng dụng không mở","Cài đặt phần mềm","Trình duyệt thoát đột ngột","Application update failed","Excel crashes","Windows installation issue","Không mở được Excel","Browser crashes on launch"],
    "Email":["Không nhận email","Hộp thư đầy","Outlook không đồng bộ","Thư gửi bị trả lại","Không gửi được mail","Mailbox full","Outlook sync failed","Missing email","Lỗi gửi thư Outlook","Email delivery failed"]
}
SUFFIXES=['tại phòng họp','sau khi khởi động','từ đầu ca','sau cập nhật','khi làm việc từ xa','on desktop','after login','this morning','sau khi đổi máy','at the office']
CATEGORIES=list(CONFIG)
LIMITS={'P1':60,'P2':240,'P3':480,'P4':1440}
START=date(2026,9,1)


def generate():
    seed=2026
    def rand(n):
        nonlocal seed
        seed=(1664525*seed+1013904223)%4294967296
        return (seed*n)//4294967296

    for i in range(5000):
        group=rand(100)
        category=CATEGORIES[sum(group>=v for v in (29,48,69,87))]
        template=i%10
        description=CONFIG[category][template]+' · '+SUFFIXES[rand(10)]
        scope=rand(3)
        urgency=rand(3)
        level=[4,4,3,3,3,2,2,2,1][scope*3+urgency]
        noise=rand(100)
        if noise<9:
            level=max(1,min(4,level+(1 if noise<4 else -1)))
        priority='P'+str(level)
        agent='Agent '+chr(65+rand(8))
        day=rand(90)
        age=(89-day)*1440+rand(1440)
        duration=5+int((rand(1000)/1000)**2*LIMITS[priority]*1.4)
        status='open' if rand(100)<(17 if day>=75 else 3) or duration>age else 'closed'
        yield dict(id=f'TL-{i+1:04d}',opened=str(START+timedelta(days=day)),description=description,
                   category=category,priority=priority,agent=agent,status=status,
                   minutes=duration if status=='closed' else '',age_minutes=age if status=='open' else '',
                   impact=scope,urgency=urgency)


if __name__=='__main__':
    rows=list(generate())
    with open('synthetic.csv','w',encoding='utf-8-sig',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=rows[0])
        writer.writeheader()
        writer.writerows(rows)
