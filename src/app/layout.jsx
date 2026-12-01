import './globals.css';

export const metadata = {
  title: 'Visitlens',
  description: 'See who visits your websites and what they do there.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
