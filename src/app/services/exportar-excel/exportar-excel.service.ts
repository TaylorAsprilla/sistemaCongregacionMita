import { Injectable } from '@angular/core';
// exceljs pesa cientos de kB: se carga solo al exportar.
import { saveAs } from 'file-saver';

@Injectable({
  providedIn: 'root',
})
export class ExportarExcelService {
  async exportToExcel(data: any[], fileName: string): Promise<void> {
    const { Workbook } = await import('exceljs');
    const workbook = new Workbook();
    const worksheet = workbook.addWorksheet('Datos');

    if (data.length > 0) {
      worksheet.columns = Object.keys(data[0]).map((key) => ({ header: key, key }));
      data.forEach((row) => {
        worksheet.addRow(row);
      });
    }

    workbook.xlsx.writeBuffer().then((buffer) => {
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      saveAs(blob, `${fileName}_${new Date().getTime()}.xlsx`);
    });
  }
}
