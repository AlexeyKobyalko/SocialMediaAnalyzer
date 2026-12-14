import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ExportActions from './ExportActions';
import { extractFilenameFromHeaders, downloadBlobFile } from '../../utils/fileDownload';

vi.mock('../../api', () => ({
  exportPosts: vi.fn(),
}));

import { exportPosts } from '../../api';

describe('ExportActions and fileDownload utilities', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('extracts filename from headers with fallback and downloads blob', () => {
    expect(
      extractFilenameFromHeaders(
        { 'content-disposition': 'attachment; filename="sma-posts-2026-12-14.csv"' },
        'fallback.csv'
      )
    ).toBe('sma-posts-2026-12-14.csv');
    expect(extractFilenameFromHeaders({}, 'fallback.json')).toBe('fallback.json');

    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    downloadBlobFile(new Blob(['{}'], { type: 'application/json' }), 'test.json');
    expect(createUrlSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:mock-url');

    createUrlSpy.mockRestore();
    revokeUrlSpy.mockRestore();
    clickSpy.mockRestore();
  });

  it('disables buttons when count is 0 and downloads JSON/CSV with filters', async () => {
    const onNotify = vi.fn();
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const { rerender } = render(
      <ExportActions params={{ platform: 'Twitter' }} count={0} onNotify={onNotify} />
    );
    expect(screen.getByRole('button', { name: /JSON/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /CSV/i })).toBeDisabled();

    exportPosts.mockResolvedValueOnce({
      data: new Blob(['{"posts":[]}'], { type: 'application/json' }),
      headers: { 'content-disposition': 'attachment; filename="sma-posts-2026-12-14.json"' },
    });

    rerender(
      <ExportActions params={{ platform: 'Twitter' }} count={3} onNotify={onNotify} />
    );

    fireEvent.click(screen.getByRole('button', { name: /JSON/i }));

    await waitFor(() => {
      expect(exportPosts).toHaveBeenCalledWith({ platform: 'Twitter', format: 'json' });
      expect(onNotify).toHaveBeenCalledWith('Выгружено публикаций (3) в JSON');
    });

    exportPosts.mockRejectedValueOnce(new Error('Network error'));
    fireEvent.click(screen.getByRole('button', { name: /CSV/i }));

    await waitFor(() => {
      expect(onNotify).toHaveBeenCalledWith('Не удалось выгрузить данные с сервера', true);
    });

    createUrlSpy.mockRestore();
    revokeUrlSpy.mockRestore();
    clickSpy.mockRestore();
  });
});
