export function downloadCsv(name: string, rows: readonly (readonly string[])[]) {
  const csv = rows.map((row) => row.map((value) => {
    const safe = /^[\t\r\n ]*[=+@-]/.test(value) || /^[\t\r\n]/.test(value) ? `'${value}` : value
    return `"${safe.replaceAll('"', '""')}"`
  }).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${name}.csv`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
