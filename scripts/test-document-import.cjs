const test = require('node:test')
const assert = require('node:assert/strict')
const XLSX = require('xlsx')
const { parseDocumentBuffer } = require('../api/_lib/kb-parser')

// 使用内存工作簿验证升级后仍能读取旧版和新版表格。
for (const bookType of ['xls', 'xlsx', 'csv']) {
  test(`知识库导入 ${bookType} 时保留课程编号、中文和学分`, async () => {
    const rows = [['课程', '学分'], ['ECON 1020', 3]]
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), '课程表')
    const data = XLSX.write(book, { type: 'buffer', bookType })
    const result = await parseDocumentBuffer(data, { fileName: 'courses.' + bookType })
    assert.deepEqual(result.tables[0].sample, rows)
    assert.match(result.rawText, /ECON 1020 \| 3/)
  })
}
