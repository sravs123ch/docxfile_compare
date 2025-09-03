import React from 'react';
import { Table, Image, FileText, AlertTriangle } from 'lucide-react';

const DetailedReport = ({ report }) => {
  if (!report) return null;
  const { lines, tables, images } = report;

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 space-y-8">
      <div className="border-b border-gray-200 pb-4">
        <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Detailed Comparison Report
        </h3>
        <p className="text-sm text-gray-600 mt-1">
          Comprehensive analysis of all document elements including text, tables, images, and structure
        </p>
      </div>

      {/* Line-by-line Analysis */}
      <div>
        <h4 className="text-base font-semibold text-gray-700 mb-4 flex items-center gap-2">
          <FileText className="h-4 w-4" />
          Line-by-line Analysis ({lines.length} elements)
        </h4>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm border border-gray-200 rounded-lg">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-3 py-3 text-left text-gray-600 font-medium border-b border-gray-200 w-16">
                  Original
                </th>
                <th className="px-3 py-3 text-left text-gray-600 font-medium border-b border-gray-200 w-16">
                  Modified
                </th>
                <th className="px-3 py-3 text-left text-gray-600 font-medium border-b border-gray-200 w-24">
                  Type
                </th>
                <th className="px-3 py-3 text-left text-gray-600 font-medium border-b border-gray-200 w-32">
                  Status
                </th>
                <th className="px-3 py-3 text-left text-gray-600 font-medium border-b border-gray-200">
                  Content Differences
                </th>
                <th className="px-3 py-3 text-left text-gray-600 font-medium border-b border-gray-200 w-48">
                  Changes
                </th>
              </tr>
            </thead>
            <tbody>
              {lines.map((ln, idx) => (
                <tr key={idx} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                  <td className="px-3 py-3 text-gray-500 font-mono text-xs">
                    {ln.v1 || '—'}
                  </td>
                  <td className="px-3 py-3 text-gray-500 font-mono text-xs">
                    {ln.v2 || '—'}
                  </td>
                  <td className="px-3 py-3">
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                      {ln.elementType || 'text'}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <span className={getStatusBadgeClass(ln.status)}>
                      {ln.status}
                    </span>
                  </td>
                  <td className="px-3 py-3 max-w-md">
                    <div className="word-document-preview text-sm" dangerouslySetInnerHTML={{ __html: ln.diffHtml }} />
                  </td>
                  <td className="px-3 py-3 text-gray-600">
                    {ln.formatChanges && ln.formatChanges.length > 0 ? (
                      <ul className="list-disc pl-4 space-y-1">
                        {ln.formatChanges.map((change, i) => (
                          <li key={i} className="text-xs">{change}</li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-gray-400 text-xs">No changes</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Table Analysis */}
      <div>
        <h4 className="text-base font-semibold text-gray-700 mb-4 flex items-center gap-2">
          <Table className="h-4 w-4" />
          Table Analysis ({tables.length} changes)
        </h4>
        {tables.length === 0 ? (
          <div className="bg-gray-50 rounded-lg p-6 text-center">
            <Table className="h-8 w-8 text-gray-400 mx-auto mb-2" />
            <p className="text-sm text-gray-500">No table changes detected</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm border border-gray-200 rounded-lg">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-3 text-left text-gray-600 font-medium border-b border-gray-200">
                    Location
                  </th>
                  <th className="px-3 py-3 text-left text-gray-600 font-medium border-b border-gray-200">
                    Status
                  </th>
                  <th className="px-3 py-3 text-left text-gray-600 font-medium border-b border-gray-200">
                    Content Changes
                  </th>
                </tr>
              </thead>
              <tbody>
                {tables.map((table, i) => (
                  <tr key={i} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                    <td className="px-3 py-3 font-medium">
                      {table.table}
                      {table.row && `, Row ${table.row}`}
                      {table.col && `, Column ${table.col}`}
                    </td>
                    <td className="px-3 py-3">
                      <span className={getStatusBadgeClass(table.status)}>
                        {table.status}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      {table.diffHtml ? (
                        <div className="word-document-preview" dangerouslySetInnerHTML={{ __html: table.diffHtml }} />
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Image Analysis */}
      <div>
        <h4 className="text-base font-semibold text-gray-700 mb-4 flex items-center gap-2">
          <Image className="h-4 w-4" />
          Image Analysis ({images.length} changes)
        </h4>
        {images.length === 0 ? (
          <div className="bg-gray-50 rounded-lg p-6 text-center">
            <Image className="h-8 w-8 text-gray-400 mx-auto mb-2" />
            <p className="text-sm text-gray-500">No image changes detected</p>
          </div>
        ) : (
          <div className="space-y-3">
            {images.map((img, i) => (
              <div key={i} className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-gray-700">
                    Image #{img.index || i + 1}
                  </span>
                  <span className={getStatusBadgeClass(img.status)}>
                    {img.status}
                  </span>
                </div>
                {img.changes && img.changes.length > 0 && (
                  <ul className="list-disc pl-5 space-y-1">
                    {img.changes.map((change, j) => (
                      <li key={j} className="text-sm text-gray-600">{change}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Summary Statistics */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-6 border border-blue-200">
        <h4 className="text-base font-semibold text-gray-700 mb-4 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4" />
          Analysis Summary
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div className="bg-white rounded-lg p-4 border border-blue-200">
            <div className="text-lg font-bold text-blue-600">
              {lines.filter(l => l.status !== 'UNCHANGED').length}
            </div>
            <div className="text-gray-600">Content Changes</div>
          </div>
          <div className="bg-white rounded-lg p-4 border border-blue-200">
            <div className="text-lg font-bold text-blue-600">{tables.length}</div>
            <div className="text-gray-600">Table Changes</div>
          </div>
          <div className="bg-white rounded-lg p-4 border border-blue-200">
            <div className="text-lg font-bold text-blue-600">{images.length}</div>
            <div className="text-gray-600">Image Changes</div>
          </div>
        </div>
      </div>
    </div>
  );
};

const getStatusBadgeClass = (status) => {
  const baseClass = 'inline-flex items-center px-2 py-1 rounded-full text-xs font-medium';
  
  switch (status) {
    case 'UNCHANGED': 
      return `${baseClass} bg-gray-100 text-gray-700`;
    case 'ADDED': 
      return `${baseClass} bg-green-100 text-green-700`;
    case 'REMOVED': 
      return `${baseClass} bg-red-100 text-red-700`;
    case 'MODIFIED': 
      return `${baseClass} bg-yellow-100 text-yellow-700`;
    case 'FORMATTING-ONLY': 
      return `${baseClass} bg-blue-100 text-blue-700`;
    default: 
      return `${baseClass} bg-gray-100 text-gray-700`;
  }
};

export default DetailedReport;