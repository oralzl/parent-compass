import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "养育罗盘",
  description: "本地优先的儿童观察日志系统"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
