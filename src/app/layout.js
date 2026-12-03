import './globals.css';

export const metadata = {
  title: 'پنل مدیریت Map.ir',
  description: 'سیستم مدیریت داخلی Map.ir',
};

export default function RootLayout({ children }) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
