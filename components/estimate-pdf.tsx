import { Document, Font, Page, pdf, StyleSheet, Text, View } from "@react-pdf/renderer";
import { groupByCategory, money, percent, type Estimate } from "@/lib/estimate";

// Keep words whole. The default splits them, e.g. "van-ity".
Font.registerHyphenationCallback((word) => [word]);

const s = StyleSheet.create({
  page: { padding: 48, paddingBottom: 64, fontFamily: "Helvetica", fontSize: 10.5, color: "#17201c" },
  // Not on the page: react-pdf re-multiplies an inherited lineHeight for the page number and draws it off the page.
  body: { fontSize: 10.5, lineHeight: 1.4 },
  bold: { fontFamily: "Helvetica-Bold" },
  header: { flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 2, borderColor: "#17201c", paddingBottom: 14, marginBottom: 18 },
  title: { fontFamily: "Helvetica-Bold", fontSize: 22, lineHeight: 1.2, marginBottom: 6 },
  category: { fontFamily: "Helvetica-Bold", fontSize: 12, marginTop: 14, marginBottom: 2 },
  row: { flexDirection: "row", borderBottomWidth: 0.5, borderColor: "#c5ccc7", paddingVertical: 6 },
  description: { flex: 1, paddingRight: 12 },
  quantity: { width: 85 },
  price: { width: 75, textAlign: "right" },
  amount: { width: 85, textAlign: "right" },
  muted: { color: "#4d5a54" },
  totals: { marginTop: 18, marginLeft: "auto", width: 230 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  grand: { borderTopWidth: 2, borderColor: "#17201c", marginTop: 4, paddingTop: 7, fontFamily: "Helvetica-Bold", fontSize: 14 },
  notes: { marginTop: 24 },
  footer: { position: "absolute", bottom: 30, left: 48, right: 48, fontSize: 9, color: "#4d5a54", textAlign: "center" },
});

function EstimateDocument({ estimate }: { estimate: Estimate }) {
  const date = new Date().toLocaleDateString("en-US", { dateStyle: "long" });
  return (
    <Document title={`${estimate.projectName} estimate`}>
      <Page size="LETTER" style={s.page}>
        <View style={s.body}>
          <View style={s.header}>
            <View style={{ flex: 1, paddingRight: 20 }}>
              <Text style={s.title}>{estimate.projectName}</Text>
              {estimate.clientName && <Text>{estimate.clientName}</Text>}
              {estimate.address && <Text>{estimate.address}</Text>}
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={[s.bold, { fontSize: 14 }]}>Estimate</Text>
              <Text>{date}</Text>
            </View>
          </View>

          <View style={[s.row, s.bold]}>
            <Text style={s.description}>Description</Text>
            <Text style={s.quantity}>Quantity</Text>
            <Text style={s.price}>Price</Text>
            <Text style={s.amount}>Amount</Text>
          </View>
          {groupByCategory(estimate.items).map(([category, items]) => (
            <View key={category}>
              {items.map((item, index) => (
                <View key={item.id} wrap={false}>
                  {/* Inside the first item, so a heading is never left alone at the bottom of a page. */}
                  {index === 0 && <Text style={s.category}>{category}</Text>}
                  <View style={s.row}>
                    <View style={s.description}>
                      <Text>{item.description}</Text>
                      {item.notes && <Text style={s.muted}>{item.notes}</Text>}
                    </View>
                    <Text style={s.quantity}>{`${item.quantity.toLocaleString("en-US")} ${item.unit}`}</Text>
                    <Text style={s.price}>{money(item.unitPrice)}</Text>
                    <Text style={s.amount}>{money(item.total)}</Text>
                  </View>
                </View>
              ))}
            </View>
          ))}

          <View style={s.totals} wrap={false}>
            <View style={s.totalRow}>
              <Text>Subtotal</Text>
              <Text>{money(estimate.subtotal)}</Text>
            </View>
            <View style={s.totalRow}>
              <Text>{`Tax (${percent(estimate.taxRate)})`}</Text>
              <Text>{money(estimate.tax)}</Text>
            </View>
            <View style={[s.totalRow, s.grand]}>
              <Text>Total</Text>
              <Text>{money(estimate.total)}</Text>
            </View>
          </View>

          {estimate.notes.length > 0 && (
            <View style={s.notes}>
              <Text style={s.category}>Notes</Text>
              {estimate.notes.map((note, index) => (
                <Text key={index}>{`•  ${note}`}</Text>
              ))}
            </View>
          )}
        </View>

        <Text
          style={s.footer}
          fixed
          render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
        />
      </Page>
    </Document>
  );
}

export const renderEstimatePdf = (estimate: Estimate) =>
  pdf(<EstimateDocument estimate={estimate} />).toBlob();
