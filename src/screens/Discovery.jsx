const QS = [
  'Which single task wastes the most hours each month: chasing arrears, reconciling water sub-meters, tracking repair expenses, or issuing receipts?',
  'How do you verify that maintenance money sent to your caretaker was spent on genuine repairs?',
  'Do you charge a separate monthly service charge (security, garbage, compound lighting) alongside rent, and how do you track it?',
  'Would your tenants prefer automated WhatsApp invoices and downloadable PDF receipts?',
  'Would a flat fee of UGX 3,000–5,000 per unit per month make sense, or how do you budget for property administration today?',
];
export default function Discovery() {
  return <>
    <h2>Co-design discovery questions</h2><p className="lede">Ask these while walking the owner through the demo.</p>
    {QS.map((q, i) => <div key={i} className="card"><b>{i + 1}.</b> {q}<textarea rows="2" placeholder="Owner’s answer…" /></div>)}
  </>;
}
