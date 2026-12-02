"use client";

import ItemTable from "@/components/ItemTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Customer, LineItem, Product, Quotation } from "@/types";
import { ArrowLeft, Save } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function EditQuotationPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [date, setDate] = useState("");
  const [status, setStatus] = useState("Draft");
  const [note, setNote] = useState("");
  const [items, setItems] = useState<LineItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/customers").then(r => r.json()),
      fetch("/api/products?active=true").then(r => r.json()),
      fetch("/api/quotations/" + id).then(r => r.json()),
    ]).then(([c, p, q]: [Customer[], Product[], Quotation]) => {
      setCustomers(c);
      setProducts(p);
      setCustomerId(q.customerId);
      setDate(new Date(q.date).toISOString().slice(0, 10));
      setStatus(q.status);
      setNote(q.note ?? "");
      setItems((q.items ?? []).map(i => ({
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
      const res = await fetch("/api/quotations/" + id, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: customerId || null,
          date: new Date(date).toISOString(),
          status,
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
      router.push("/quotations/" + id);
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-5 w-full">
      <div className="flex items-center gap-3">
        <Link href={"/quotations/" + id}><Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button></Link>
        <h2 className="text-lg font-semibold text-gray-900">Edit Quotation</h2>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <Card>
          <CardHeader><CardTitle className="text-sm">Quotation Details</CardTitle></CardHeader>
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
                <option value="Draft">Draft</option>
                <option value="Sent">Sent</option>
                <option value="Accepted">Accepted</option>
                <option value="Rejected">Rejected</option>
              </select>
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
          <Link href={"/quotations/" + id}><Button type="button" variant="outline">Cancel</Button></Link>
        </div>
      </form>
    </div>
  );
}
