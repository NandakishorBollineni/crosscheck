import './globals.css';

export const metadata = {
  title: 'Crosscheck',
  description: 'A research agent that answers only from what it retrieved, and a second agent whose only job is to catch it.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
