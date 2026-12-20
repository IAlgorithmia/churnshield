import { DatasetUploader } from "@/components/model/dataset-uploader";
import { DatasetHistory } from "@/components/model/dataset-history";

export default function DatasetsPage() {
  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">Data onboarding</p>
          <h1>Upload customer-month data without the spreadsheet dread spiral.</h1>
          <p className="lede">V1 accepts CSV files with customer, segment, revenue, month, usage, support, and tenure fields. Uploads are validated and audit logged.</p>
        </div>
      </header>

      <section className="grid cols-2">
        <DatasetUploader />
        <div className="panel">
          <h2>Connector-ready contract</h2>
          <p>CSV is the v1 path, but the normalized schema is already shaped for CRM, billing, support, and product analytics connectors.</p>
          <div className="driver-card">
            <strong>Safe by default</strong>
            <p className="muted">Uploads are tenant scoped, size checked, content-type checked, and written to the audit trail.</p>
          </div>
        </div>
      </section>

      <section className="panel" style={{ marginTop: 18 }}>
        <h2>Upload history</h2>
        <DatasetHistory />
      </section>
    </>
  );
}
