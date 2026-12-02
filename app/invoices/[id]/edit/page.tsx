"use client";

import ItemTable from "@/components/ItemTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/utils";
import type { Customer, Invoice, LineItem, Product } from "@/types";
import { ArrowLeft, Save } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function EditInvoicePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [date, setDate] = useState("");
  const [status, setStatus] = useState("Unpaid");
  const [advancePaid, setAdvancePaid] = useState("");
  const [note, setNote] = useState("");
  const [items, setItems] = useState<LineItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/customers").then(r => r.json()),
      fetch("/api/products?active=true").then(r => r.json()),
      fetch("/api/invoices/" + id).then(r => r.json()),
    ]).then(([c, p, inv]: [Customer[], Product[], Invoice]) => {
      setCustomers(c);
      setProducts(p);
      setCustomerId(inv.customerId);
      setDate(new Date(inv.date).toISOString().slice(0, 10));
      setStatus(inv.status);
      setAdvancePaid(inv.advancePaid ? String(inv.advancePaid) : "");
      setNote(inv.note ?? "");
      setItems((inv.items ?? []).map(i => ({
        productId: i.productId ?? "",
        name: i.name,
        description: i.description ?? "",
        category: (i.category && i.category !== "General" ? i.category : (p as Product[]).find(pr => pr.id === i.productId)?.category) || i.category || "General",
        quantity: i.quantity,
        unitPrice: i.unitPrice,
            zeroPriceLabel: i.zeroPriceLabel ?? "Free",
        discount: i.discount,
        warranty: (i.warranty ?? "").replace("Year(s)", "Year Warranty").replace("Month(s)", "Month Warranty"),
        total: i.total,
      })));
    });
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/invoices/" + id, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: customerId || null,
          date: new Date(date).toISOString(),
          status,
          advancePaid: advancePaid.trim() === "" ? 0 : parseFloat(advancePaid) || 0,
          note,
          items: items.filter(i => i.name.trim()).map(i => ({
            productId: i.productId || undefined,
            name: i.name,
            description: i.description,
            category: i.category || "General",
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            zeroPriceLabel: i.zeroPriceLabel ?? "Free",
            discount: i.discount,
            warranty: i.warranty,
          })),
        }),
      });
      if (!res.ok) { const d = await res.json(); setError(d.error ?? "Failed to save."); return; }
      router.push("/invoices/" + id);
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-5 w-full">
      <div className="flex items-center gap-3">
        <Link href={"/invoices/" + id}><Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button></Link>
        <h2 className="text-lg font-semibold text-gray-900">Edit Invoice</h2>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <Card>
          <CardHeader><CardTitle className="text-sm">Invoice Details</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1 sm:col-span-1">
              <Label>Customer (optional)</Label>
              <select value={customerId} onChange={e => setCustomerId(e.target.value)} className="w-full h-10 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="">Select customer...</option>
                {customers.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.businessName ? `${c.businessName} (${c.name})` : c.name} — {c.mobile}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Date *</Label>
              <input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full h-10 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="space-y-1">
              <Label>Status</Label>
              <select value={status} onChange={e => setStatus(e.target.value)} className="w-full h-10 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="Unpaid">Unpaid</option>
                <option value="Partially Paid">Partially Paid</option>
                <option value="Paid">Paid</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label>Advance Paid (LKR)</Label>
              <input
                type="number" min="0" step="0.01"
                value={advancePaid}
                onChange={e => setAdvancePaid(e.target.value)}
                placeholder="0.00"
                className="w-full h-10 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {(() => {
                const adv = parseFloat(advancePaid) || 0;
                const total = items.reduce((s, i) => s + (i.quantity * i.unitPrice - (i.discount || 0)), 0);
                if (adv <= 0) return <p className="text-xs text-gray-400">Enter the advance received — balance shows on the invoice automatically.</p>;
                return (
                  <p className="text-xs">
                    <span className="text-green-600 font-medium">Received {formatCurrency(adv)}</span>
                    <span className="text-gray-400 mx-1">·</span>
                    <span className="text-orange-600 font-medium">Balance {formatCurrency(Math.max(0, total - adv))}</span>
                    {adv >= total && total > 0 && <span className="ml-1 text-emerald-600 font-semibold">→ Paid ✓</span>}
                  </p>
                );
              })()}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Items</CardTitle></CardHeader>
          <CardContent>
            {items.length > 0 && <ItemTable items={items} products={products} onChange={setItems} />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Note</CardTitle></CardHeader>
          <CardContent>
            <Textarea value={note} onChange={e => setNote(e.target.value)} rows={3} className="resize-none" />
          </CardContent>
        </Card>

        {error && <p className="text-sm text-red-500">{error}</p>}

        <div className="flex gap-3">
          <Button type="submit" disabled={saving} className="gap-2">
            <Save className="h-4 w-4" />{saving ? "Saving..." : "Save Changes"}
          </Button>
          <Link href={"/invoices/" + id}><Button type="button" variant="outline">Cancel</Button></Link>
        </div>
      </form>
    </div>
  );
}
