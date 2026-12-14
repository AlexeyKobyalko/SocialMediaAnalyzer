import { useState } from 'react';
import { exportPosts } from '../../api';
import { downloadBlobFile, extractFilenameFromHeaders } from '../../utils/fileDownload';
import Button from '../ui/Button';
import Icon from '../ui/Icon';

function ExportActions({
  params = {},
  count = 0,
  scope = 'posts',
  onNotify,
}) {
  const [downloadingFormat, setDownloadingFormat] = useState(null);

  const handleDownload = async (format) => {
    if (count === 0 || downloadingFormat) return;
    setDownloadingFormat(format);

    try {
      const response = await exportPosts({ ...params, format });
      const dateStamp = new Date().toISOString().slice(0, 10);
      const fallbackName = `sma-${scope}-${dateStamp}.${format}`;
      const filename = extractFilenameFromHeaders(response.headers, fallbackName);
      const mimeType =
        format === 'csv'
          ? 'text/csv;charset=utf-8'
          : 'application/json;charset=utf-8';
      const blob =
        response.data instanceof Blob
          ? response.data
          : new Blob([response.data], { type: mimeType });

      downloadBlobFile(blob, filename);
      onNotify?.(`Выгружено публикаций (${count}) в ${format.toUpperCase()}`);
    } catch {
      onNotify?.('Не удалось выгрузить данные с сервера', true);
    } finally {
      setDownloadingFormat(null);
    }
  };

  return (
    <div className="export-actions" role="group" aria-label="Экспорт публикаций">
      <Button
        variant="ghost"
        size="sm"
        disabled={count === 0 || Boolean(downloadingFormat)}
        onClick={() => handleDownload('json')}
        aria-label={`Скачать выборку в JSON (${count})`}
      >
        <Icon name="download" size="sm" />
        {downloadingFormat === 'json' ? 'Загрузка...' : 'JSON'}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        disabled={count === 0 || Boolean(downloadingFormat)}
        onClick={() => handleDownload('csv')}
        aria-label={`Скачать выборку в CSV (${count})`}
      >
        <Icon name="download" size="sm" />
        {downloadingFormat === 'csv' ? 'Загрузка...' : 'CSV'}
      </Button>
    </div>
  );
}

export default ExportActions;
