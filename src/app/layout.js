import './globals.css';

export const metadata = {
  title: 'Cascado — Beautiful Project Timelines',
  description: 'Create, customize, and share stunning project timelines. Zero friction, zero signup.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
