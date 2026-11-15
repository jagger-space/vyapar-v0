import { LoaderCircle } from "lucide-react";

function DataTable({ columns, data, loading = false, emptyMessage = "No records found", onRowClick, rowKey = "id" }) {
  return (
    <div className="overflow-x-auto">
      <table className="table min-w-full">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} className={column.headerClassName}>{column.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td colSpan={columns.length}>
                <div className="flex items-center justify-center gap-2 py-10 text-slate-500">
                  <LoaderCircle className="h-5 w-5 animate-spin" /> Loading…
                </div>
              </td>
            </tr>
          ) : data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="py-12 text-center text-slate-500">{emptyMessage}</td>
            </tr>
          ) : (
            data.map((row) => (
              <tr
                key={typeof rowKey === "function" ? rowKey(row) : row[rowKey]}
                className={onRowClick ? "cursor-pointer transition-colors hover:bg-orange-50/60" : undefined}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                onKeyDown={onRowClick ? (event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onRowClick(row);
                  }
                } : undefined}
              >
                {columns.map((column) => (
                  <td key={column.key} className={column.className}>
                    {column.render ? column.render(row) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export default DataTable;
