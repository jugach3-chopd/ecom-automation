import "./globals.css";

export const metadata = { title: "EcomAutomation - 이커머스 자동화 플랫폼" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
