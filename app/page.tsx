export default function Home() {
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", padding: "2rem", maxWidth: "800px", margin: "0 auto" }}>
      <h1>FlowCare Oman API</h1>
      <p>Queue &amp; Appointment Booking System — Backend API Server</p>

      <h2>Public Endpoints</h2>
      <ul>
        <li><code>GET /api/public/branches</code> — List all branches</li>
        <li><code>GET /api/public/branches/:branchId/services</code> — List services by branch</li>
        <li><code>GET /api/public/branches/:branchId/slots</code> — List available slots</li>
      </ul>

      <h2>Authentication</h2>
      <ul>
        <li><code>POST /api/auth/register</code> — Register customer (multipart form)</li>
        <li><code>POST /api/auth/login</code> — Login (Basic Auth header)</li>
      </ul>

      <h2>Appointments (Authenticated)</h2>
      <ul>
        <li><code>GET /api/appointments</code> — List appointments</li>
        <li><code>POST /api/appointments</code> — Book appointment</li>
        <li><code>GET /api/appointments/:id</code> — Get appointment details</li>
        <li><code>POST /api/appointments/:id/cancel</code> — Cancel appointment</li>
        <li><code>POST /api/appointments/:id/reschedule</code> — Reschedule appointment</li>
        <li><code>PATCH /api/appointments/:id/status</code> — Update status</li>
        <li><code>GET /api/appointments/:id/attachment</code> — Get attachment</li>
      </ul>

      <h2>Slots (Manager/Admin)</h2>
      <ul>
        <li><code>GET /api/slots</code> — List slots</li>
        <li><code>POST /api/slots</code> — Create slot(s)</li>
        <li><code>PATCH /api/slots/:id</code> — Update slot</li>
        <li><code>DELETE /api/slots/:id</code> — Soft delete slot</li>
      </ul>

      <h2>Staff (Manager/Admin)</h2>
      <ul>
        <li><code>GET /api/staff</code> — List staff</li>
        <li><code>POST /api/staff/:id/assign</code> — Assign staff to service</li>
        <li><code>DELETE /api/staff/:id/assign</code> — Unassign staff</li>
      </ul>

      <h2>Customers (Manager/Admin)</h2>
      <ul>
        <li><code>GET /api/customers</code> — List customers</li>
        <li><code>GET /api/customers/:id</code> — Get customer details</li>
        <li><code>GET /api/customers/:id/id-image</code> — Get customer ID image (Admin)</li>
      </ul>

      <h2>Audit Logs (Manager/Admin)</h2>
      <ul>
        <li><code>GET /api/audit-logs</code> — View audit logs</li>
        <li><code>GET /api/audit-logs/export</code> — Export CSV (Admin)</li>
      </ul>

      <h2>Admin</h2>
      <ul>
        <li><code>GET /api/admin/retention</code> — Get retention period</li>
        <li><code>PATCH /api/admin/retention</code> — Update retention period</li>
        <li><code>POST /api/admin/cleanup</code> — Harddelete expired slots</li>
      </ul>

      <p style={{ marginTop: "2rem", color: "#666" }}>
        All endpoints except public ones require Basic Authentication.
        This is not a frontend app, so you wont find a UI here. Use tools like Postman or curl to interact with the API.
        <br />
        Default admin: <code>admin@flowcare.om</code> / <code>Admin@123</code>
      </p>
      <p style={{ marginTop: "1rem", textAlign: "center", color: "#999" }}>Ahmed Almalki</p>
    </div>
  );
}
