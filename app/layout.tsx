export const metadata = {
  title: "FlowCare API - Ahmed Almalki submission",
  description: "Queue & Appointment Booking System",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
