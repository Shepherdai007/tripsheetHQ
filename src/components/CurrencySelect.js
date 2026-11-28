import { currencyOptions } from "@/lib/trip-format";

export default function CurrencySelect({ value, onChange, required, style, labelStyle }) {
  return (
    <label style={labelStyle}>
      Currency
      <select value={value} onChange={onChange} required={required} style={style}>
        <option value="">Select currency</option>
        {currencyOptions.map(([code, name]) => (
          <option key={code} value={code}>{name ? `${code} — ${name}` : code}</option>
        ))}
      </select>
    </label>
  );
}
