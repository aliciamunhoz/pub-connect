import { t } from '../i18n/translate'

/** Tabela a exportar: título, subtítulo e linhas (a primeira é o cabeçalho). */
export type Tabela = { title: string; subtitle: string; rows: string[][] }

/** Descarrega um ficheiro gerado no browser. */
export function downloadBlob(blob: Blob, filename: string): void {
  // Cria um link temporário para o ficheiro e simula o clique para o descarregar.
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

/** Gera um CSV separado por `;` (o formato que o Excel em PT abre diretamente), com BOM para os acentos. */
export function csvBlob(rows: string[][]): Blob {
  // Valores com aspas, `;` ou quebras de linha ficam entre aspas (as aspas internas duplicam).
  const escape = (value: string) => (/[";\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value)
  const text = rows.map((row) => row.map(escape).join(';')).join('\n')
  // O BOM no início faz o Excel ler os acentos corretamente.
  return new Blob([`﻿${text}`], { type: 'text/csv;charset=utf-8' })
}

/** Tabela do CRC-32, usada pelo formato ZIP. */
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  // Tabela pré-calculada do CRC-32 (polinómio 0xEDB88320), para calcular o checksum depressa.
  let c = n
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

/** Calcula o CRC-32 de um ficheiro, exigido pelo formato ZIP. */
function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

/** Cria um ZIP sem compressão. Um `.xlsx` é um ZIP com ficheiros XML, por isso não é preciso nenhuma biblioteca. */
function zip(files: { name: string; content: string }[]): Blob {
  const encoder = new TextEncoder()
  const parts: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0

  for (const file of files) {
    const name = encoder.encode(file.name)
    const data = encoder.encode(file.content)
    const crc = crc32(data)

    // Cabeçalho local de cada ficheiro (30 bytes); 0x0800 indica nomes em UTF-8; sem compressão.
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(4, 20, true)
    local.setUint16(6, 0x0800, true)
    local.setUint32(14, crc, true)
    local.setUint32(18, data.length, true)
    local.setUint32(22, data.length, true)
    local.setUint16(26, name.length, true)
    parts.push(new Uint8Array(local.buffer), name, data)

    // Entrada do diretório central (46 bytes), que aponta para o cabeçalho local pelo `offset`.
    const entry = new DataView(new ArrayBuffer(46))
    entry.setUint32(0, 0x02014b50, true)
    entry.setUint16(4, 20, true)
    entry.setUint16(6, 20, true)
    entry.setUint16(8, 0x0800, true)
    entry.setUint32(16, crc, true)
    entry.setUint32(20, data.length, true)
    entry.setUint32(24, data.length, true)
    entry.setUint16(28, name.length, true)
    entry.setUint32(42, offset, true)
    central.push(new Uint8Array(entry.buffer), name)

    offset += 30 + name.length + data.length
  }

  const centralSize = central.reduce((sum, part) => sum + part.length, 0)
  // Fim do diretório central: número de ficheiros, tamanho e posição do diretório.
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, files.length, true)
  end.setUint16(10, files.length, true)
  end.setUint32(12, centralSize, true)
  end.setUint32(16, offset, true)

  // `slice()` copia cada parte para um ArrayBuffer próprio, como o Blob espera.
  const chunks = [...parts, ...central, new Uint8Array(end.buffer)].map((part) => part.slice().buffer)
  return new Blob(chunks, { type: 'application/zip' })
}

/** Escapa texto para dentro de XML. */
const xml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Nome da coluna do Excel a partir do índice (0 → A, 26 → AA). */
function columnName(index: number): string {
  let name = ''
  // Conversão para base 26 sem zero (A–Z, depois AA, AB, …).
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name
  return name
}

/** Gera um `.xlsx` mínimo com uma folha e a primeira linha a negrito. */
export function xlsxBlob(sheetName: string, rows: string[][]): Blob {
  const header = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  // Cada célula é texto inline; a primeira linha usa o estilo 1 (negrito).
  const sheetRows = rows
    .map(
      (row, r) =>
        `<row r="${r + 1}">${row
          .map(
            (value, c) =>
              `<c r="${columnName(c)}${r + 1}" t="inlineStr"${r === 0 ? ' s="1"' : ''}><is><t xml:space="preserve">${xml(value)}</t></is></c>`,
          )
          .join('')}</row>`,
    )
    .join('')
  // Largura de cada coluna pelo texto mais comprido, entre 10 e 60 carateres.
  const widths = rows[0]
    .map((_, c) => {
      const longest = Math.max(...rows.map((row) => row[c]?.length ?? 0))
      return `<col min="${c + 1}" max="${c + 1}" width="${Math.min(Math.max(longest + 2, 10), 60)}" customWidth="1"/>`
    })
    .join('')
  // Ficheiros mínimos de um .xlsx: tipos, relações, livro, folha e estilos.
  const blob = zip([
    {
      name: '[Content_Types].xml',
      content: `${header}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    },
    {
      name: '_rels/.rels',
      content: `${header}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    },
    {
      name: 'xl/workbook.xml',
      content: `${header}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${xml(sheetName.slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content: `${header}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    },
    {
      name: 'xl/styles.xml',
      content: `${header}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`,
    },
    {
      name: 'xl/worksheets/sheet1.xml',
      content: `${header}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${widths}</cols><sheetData>${sheetRows}</sheetData></worksheet>`,
    },
  ])
  return new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

/** Códigos WinAnsi dos carateres portugueses, para o PDF mostrar os acentos com a fonte Helvetica. */
const WIN_ANSI: Record<string, number> = {
  '€': 0x80,
  '‚': 0x82,
  '„': 0x84,
  '…': 0x85,
  '‘': 0x91,
  '’': 0x92,
  '“': 0x93,
  '”': 0x94,
  '•': 0x95,
  '–': 0x96,
  '—': 0x97,
}

/** Converte texto para a codificação do PDF e escapa parênteses e barras. */
function pdfText(value: string): string {
  return [...value]
    .map((char) => {
      // Parênteses e barras delimitam texto no PDF, por isso são escapados.
      if (char === '(' || char === ')' || char === '\\') return `\\${char}`
      const code = WIN_ANSI[char] ?? char.charCodeAt(0)
      // Carateres fora da codificação WinAnsi (ex.: emoji) ficam como "?".
      if (code < 32 || code > 255) return '?'
      if (code < 127) return char
      // Carateres acentuados vão em octal (\351 = é).
      return `\\${code.toString(8).padStart(3, '0')}`
    })
    .join('')
}

/** Corta o texto para caber na largura da coluna. */
function fit(value: string, width: number, size: number): string {
  // Estimativa: cada caráter ocupa cerca de meia vez o tamanho da fonte.
  const max = Math.floor(width / (size * 0.5))
  return value.length > max ? `${value.slice(0, Math.max(max - 1, 1))}…` : value
}

/** Gera um PDF simples (A4 vertical) com uma tabela, escrito à mão e paginado quando as linhas não cabem. */
export function pdfBlob({ title, subtitle, rows }: Tabela): Blob {
  // Tamanho A4 em pontos (1/72 de polegada).
  const pageWidth = 595
  const pageHeight = 842
  const margin = 40
  const usable = pageWidth - margin * 2
  const rowHeight = 18
  const [head, ...body] = rows
  // Largura de cada coluna proporcional ao texto mais comprido (limitado a 40 carateres).
  const weights = head.map((_, c) => Math.max(...rows.map((row) => Math.min(row[c]?.length ?? 0, 40)), 8))
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  const widths = weights.map((weight) => (weight / total) * usable)
  const xs = widths.map((_, c) => margin + widths.slice(0, c).reduce((sum, w) => sum + w, 0))

  // A primeira página tem menos linhas, por causa do título e do subtítulo.
  const perFirst = Math.floor((pageHeight - margin * 2 - 70) / rowHeight)
  const perPage = Math.floor((pageHeight - margin * 2 - 24) / rowHeight)
  const pages: string[][][] = []
  // Divide as linhas por páginas; cria pelo menos uma, mesmo sem linhas.
  for (let i = 0; i < body.length || pages.length === 0; ) {
    const size = pages.length === 0 ? perFirst : perPage
    pages.push(body.slice(i, i + size))
    i += size
  }

  // Operador de texto do PDF: fonte, tamanho, posição e texto.
  const text = (x: number, y: number, font: 'F1' | 'F2', size: number, value: string) =>
    `BT /${font} ${size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td (${pdfText(value)}) Tj ET`

  const streams = pages.map((pageRows, index) => {
    const ops: string[] = []
    let y = pageHeight - margin
    if (index === 0) {
      ops.push(text(margin, y - 16, 'F2', 16, title))
      ops.push(text(margin, y - 36, 'F1', 10, subtitle))
      y -= 70
    }
    // Cabeçalho da tabela na cor principal da marca, seguido de uma linha separadora cinzenta.
    ops.push('0.478 0.082 0.208 rg')
    head.forEach((value, c) => ops.push(text(xs[c], y, 'F2', 10, fit(value, widths[c] - 6, 10))))
    ops.push('0 0 0 rg')
    ops.push(`0.8 G ${margin} ${(y - 6).toFixed(1)} m ${pageWidth - margin} ${(y - 6).toFixed(1)} l S`)
    pageRows.forEach((row) => {
      y -= rowHeight
      row.forEach((value, c) => ops.push(text(xs[c], y, 'F1', 9, fit(value, widths[c] - 6, 9))))
    })
    ops.push(text(pageWidth - margin - 60, margin - 16, 'F1', 8, t('exportar.pagina', { page: index + 1, total: pages.length })))
    return ops.join('\n')
  })

  const objects: string[] = []
  // Objetos 1–4: catálogo, lista de páginas e as duas fontes; depois, para cada página, a página e o seu conteúdo.
  const pageIds = pages.map((_, index) => 5 + index * 2)
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>'
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'
  streams.forEach((stream, index) => {
    const pageId = pageIds[index]
    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageId + 1} 0 R >>`
    objects[pageId + 1] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
  })

  let output = '%PDF-1.4\n'
  // A tabela `xref` no fim indica a posição de cada objeto no ficheiro.
  const offsets: number[] = []
  for (let id = 1; id < objects.length; id += 1) {
    offsets[id] = output.length
    output += `${id} 0 obj\n${objects[id]}\nendobj\n`
  }
  const xref = output.length
  output += `xref\n0 ${objects.length}\n0000000000 65535 f \n`
  for (let id = 1; id < objects.length; id += 1) output += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`
  output += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return new Blob([output], { type: 'application/pdf' })
}
