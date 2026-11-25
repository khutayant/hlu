import {
  CheckCircleOutlined,
  DeleteOutlined,
  ExclamationCircleFilled,
  ImportOutlined,
  ReloadOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Checkbox,
  Empty,
  Flex,
  Input,
  Popover,
  Segmented,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
  Typography,
  theme,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { TableRowSelection } from 'antd/es/table/interface';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Key,
  type ReactNode,
} from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  importMeetingAttendanceRequest,
  resolveMeetingAttendanceImportRequest,
} from '../../../handlers/meeting-attendance.handler';
import {
  listTitlesRequest,
  type Title,
} from '../../../handlers/title.handler';
import { useDialog } from '../../../providers/dialog.provider';
import { useI18n } from '../../../providers/i18n.provider';
import { useToast } from '../../../providers/toast.provider';
import type { MeetingAttendanceImportCheckServerState } from './meeting-attendance-import-panel';
import {
  FOCAL_NO_MAX_LENGTH,
  isAttendanceImportRowValid,
  normalizeFocalNo,
  validateAttendanceImportRows,
  type AttendanceImportColumn,
  type AttendanceImportMessages,
  type AttendanceImportRow,
} from './meeting-attendance-import.tool';

type ServerBucket = 'ready' | 'duplicate';

const CELL_CONTROL_STYLE: CSSProperties = {
  width: '100%',
  maxWidth: '100%',
  overflowX: 'auto',
  overflowY: 'hidden',
  whiteSpace: 'nowrap',
  lineHeight: '22px',
  height: 24,
};

function errorCellProps(hasError: boolean) {
  return hasError ? { className: 'employee-import-cell-invalid' } : {};
}

function TitleSelectCell({
  value,
  unmatched,
  errorDetail,
  options,
  loading,
  disabled,
  placeholder,
  onChange,
}: {
  value: string;
  unmatched: boolean;
  errorDetail: string;
  options: { value: string; label: string }[];
  loading?: boolean;
  disabled?: boolean;
  placeholder: string;
  onChange: (next: string) => void;
}) {
  const { token } = theme.useToken();
  const trimmed = value.trim();

  if (unmatched && trimmed) {
    return (
      <Flex
        align='center'
        gap={6}
        style={{
          width: '100%',
          minHeight: 24,
          marginBlock: -4,
          marginInline: -8,
          paddingBlock: 4,
          paddingInline: 8,
          boxSizing: 'border-box',
          background: token.colorErrorBg,
        }}
      >
        <Typography.Text
          type='danger'
          ellipsis={{ tooltip: trimmed }}
          style={{ flex: 1, minWidth: 0, lineHeight: '22px' }}
        >
          {trimmed}
        </Typography.Text>
        <Popover
          trigger='click'
          placement='left'
          title={placeholder}
          content={
            <div style={{ maxWidth: 280 }}>
              <Typography.Text type='danger'>{errorDetail}</Typography.Text>
              <div style={{ marginTop: 8 }}>
                <Select
                  size='small'
                  showSearch
                  allowClear
                  optionFilterProp='label'
                  placeholder={placeholder}
                  style={{ width: '100%' }}
                  popupMatchSelectWidth={false}
                  options={options}
                  loading={loading}
                  disabled={disabled}
                  onChange={(next) => onChange(next ?? '')}
                />
              </div>
            </div>
          }
        >
          <Button
            type='text'
            size='small'
            danger
            disabled={disabled}
            icon={<ExclamationCircleFilled />}
            aria-label={errorDetail}
            style={{ flexShrink: 0, width: 22, height: 22, padding: 0 }}
          />
        </Popover>
      </Flex>
    );
  }

  return (
    <Select
      size='small'
      showSearch
      allowClear
      optionFilterProp='label'
      value={trimmed || undefined}
      disabled={disabled}
      loading={loading}
      placeholder={placeholder}
      style={CELL_CONTROL_STYLE}
      popupMatchSelectWidth={false}
      options={options}
      onChange={(next) => onChange(next ?? '')}
    />
  );
}

function ErrorCell({
  value,
  error,
  disabled,
  maxLength,
  onChange,
}: {
  value: string;
  error?: string;
  disabled?: boolean;
  maxLength?: number;
  onChange: (next: string) => void;
}) {
  const input = (
    <Input
      size='small'
      value={value}
      status={error ? 'error' : undefined}
      disabled={disabled}
      maxLength={maxLength}
      onChange={(event) =>
        onChange(event.target.value.replace(/[\r\n]+/g, ' '))
      }
      style={CELL_CONTROL_STYLE}
    />
  );

  if (!error) {
    return input;
  }

  return (
    <Tooltip title={error} color='red'>
      <div style={{ width: '100%', maxWidth: '100%', overflow: 'hidden' }}>
        {input}
      </div>
    </Tooltip>
  );
}

function buildStatusErrorTooltip(row: AttendanceImportRow): ReactNode {
  const lines: string[] = [];
  for (const field of ['title', 'name', 'focalNo', 'remark'] as const) {
    const message = row.errors[field];
    if (message) {
      lines.push(message);
    }
  }
  if (row.importError) {
    lines.push(row.importError);
  }
  if (lines.length === 0) {
    return null;
  }
  return (
    <div style={{ maxWidth: 320 }}>
      {lines.map((line) => (
        <div key={line} style={{ marginBottom: 4 }}>
          {line}
        </div>
      ))}
    </div>
  );
}

function isCheckServerState(
  value: unknown,
): value is MeetingAttendanceImportCheckServerState {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const rows = (value as MeetingAttendanceImportCheckServerState).rows;
  return Array.isArray(rows);
}

export function MeetingAttendanceImportCheckServerPanel({
  meetingId,
}: {
  meetingId: string;
}) {
  const { t } = useI18n();
  const { token } = theme.useToken();
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();
  const { confirmDialog } = useDialog();

  const incoming = isCheckServerState(location.state) ? location.state : null;
  const [rows, setRows] = useState<AttendanceImportRow[]>(() =>
    (incoming?.rows ?? []).filter(Boolean),
  );
  const fileName = incoming?.fileName ?? null;

  const [checking, setChecking] = useState(false);
  const [importing, setImporting] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [serverBucketByKey, setServerBucketByKey] = useState<
    Record<string, ServerBucket>
  >({});
  const [checkedOnce, setCheckedOnce] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [bucket, setBucket] = useState<ServerBucket>('ready');
  const [errorsOnly, setErrorsOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);
  const [titles, setTitles] = useState<Title[]>([]);
  const [titlesLoading, setTitlesLoading] = useState(true);
  const [titlesLoaded, setTitlesLoaded] = useState(false);
  /** Server match hints for validation — duplicates are bucketed, not field errors. */
  const [resolveHints, setResolveHints] = useState<{
    missing: Set<string>;
    matchedByFocal: Map<string, string>;
  } | null>(null);

  const messages = useMemo<AttendanceImportMessages>(
    () => ({
      nameRequired: t('meetingAttendancePanel.import.nameRequired'),
      focalNoRequired: t('meetingAttendancePanel.validation.focalNoRequired'),
      focalNoPattern: t('meetingAttendancePanel.validation.focalNoPattern'),
      focalNoMaxLength: t('meetingAttendancePanel.validation.focalNoMaxLength'),
      focalNoDuplicateFile: t(
        'meetingAttendancePanel.import.focalNoDuplicateFile',
      ),
      focalNoMissingEmployee: t(
        'meetingAttendancePanel.import.focalNoMissingEmployee',
      ),
      focalNoAlreadyAttending: t(
        'meetingAttendancePanel.import.focalNoAlreadyAttending',
      ),
    }),
    [t],
  );

  const titleNameSet = useMemo(
    () => new Set(titles.map((title) => title.name)),
    [titles],
  );

  const titleOptions = useMemo(
    () =>
      titles.map((title) => ({
        value: title.name,
        label: title.name,
      })),
    [titles],
  );

  const applyTitleMatchErrors = useCallback(
    (nextRows: AttendanceImportRow[]) => {
      if (!titlesLoaded) {
        return nextRows;
      }
      return nextRows.map((row) => {
        const name = row.title.trim();
        if (!name) {
          const errors = { ...row.errors };
          delete errors.title;
          return { ...row, errors };
        }
        const errors = { ...row.errors };
        if (!titleNameSet.has(name)) {
          errors.title = t('meetingAttendancePanel.import.titleNotFound', {
            name,
          });
        } else {
          delete errors.title;
        }
        return { ...row, errors };
      });
    },
    [titleNameSet, titlesLoaded, t],
  );

  const revalidate = useCallback(
    (nextRows: AttendanceImportRow[]) =>
      applyTitleMatchErrors(
        validateAttendanceImportRows(
          nextRows,
          messages,
          resolveHints
            ? {
                missingFocalNos: resolveHints.missing,
                matchedByFocal: resolveHints.matchedByFocal,
              }
            : undefined,
        ),
      ),
    [applyTitleMatchErrors, messages, resolveHints],
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setTitlesLoading(true);
      try {
        const result = await listTitlesRequest({
          page: 1,
          limit: 500,
          active: true,
        });
        if (!cancelled) {
          setTitles(result.items);
          setTitlesLoaded(true);
        }
      } catch {
        if (!cancelled) {
          setTitles([]);
          setTitlesLoaded(true);
        }
      } finally {
        if (!cancelled) {
          setTitlesLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setRows((current) => (current.length ? revalidate(current) : current));
  }, [revalidate]);

  const updateField = (
    key: string,
    field: AttendanceImportColumn,
    value: string,
  ) => {
    setRows((current) =>
      revalidate(
        current.map((row) =>
          row.key === key
            ? { ...row, [field]: value, importError: null }
            : row,
        ),
      ),
    );
    setDirty(true);
  };

  const runCheck = useCallback(async () => {
    if (rows.length === 0) {
      return;
    }
    setChecking(true);
    setCheckError(null);
    try {
      const focalNos = [
        ...new Set(
          rows
            .map((row) => normalizeFocalNo(row.focalNo))
            .filter(Boolean),
        ),
      ];
      const resolve = await resolveMeetingAttendanceImportRequest({
        meetingId,
        focalNos,
      });
      const alreadyAttending = new Set(resolve.alreadyAttending);
      const hints = {
        missing: new Set(resolve.missing),
        matchedByFocal: new Map(
          resolve.found.map((item) => [item.focalNo, item.displayName]),
        ),
      };
      setResolveHints(hints);

      const nextBuckets: Record<string, ServerBucket> = {};
      for (const row of rows) {
        const focalNo = normalizeFocalNo(row.focalNo);
        nextBuckets[row.key] =
          focalNo && alreadyAttending.has(focalNo) ? 'duplicate' : 'ready';
      }
      setServerBucketByKey(nextBuckets);

      setRows(
        applyTitleMatchErrors(
          validateAttendanceImportRows(rows, messages, {
            missingFocalNos: hints.missing,
            matchedByFocal: hints.matchedByFocal,
          }),
        ),
      );
      setCheckedOnce(true);
      setDirty(false);
      setPage(1);
      setSelectedRowKeys([]);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : t('meetingAttendancePanel.import.checkFailed');
      setCheckError(message);
      showToast({ message, severity: 'error' });
    } finally {
      setChecking(false);
    }
  }, [
    applyTitleMatchErrors,
    meetingId,
    messages,
    rows,
    showToast,
    t,
  ]);

  const classified = useMemo(() => {
    const readyRows: AttendanceImportRow[] = [];
    const duplicateRows: AttendanceImportRow[] = [];
    for (const row of rows) {
      if (serverBucketByKey[row.key] === 'duplicate') {
        duplicateRows.push(row);
      } else {
        readyRows.push(row);
      }
    }
    return { readyRows, duplicateRows };
  }, [rows, serverBucketByKey]);

  const bucketRows =
    bucket === 'ready' ? classified.readyRows : classified.duplicateRows;

  const errorRowCount = useMemo(
    () => bucketRows.filter((row) => !isAttendanceImportRowValid(row)).length,
    [bucketRows],
  );

  const filteredRows = useMemo(() => {
    if (!errorsOnly) {
      return bucketRows;
    }
    return bucketRows.filter((row) => !isAttendanceImportRowValid(row));
  }, [bucketRows, errorsOnly]);

  const importableReadyRows = useMemo(
    () => classified.readyRows.filter((row) => isAttendanceImportRowValid(row)),
    [classified.readyRows],
  );
  const importCount = importableReadyRows.length;

  useEffect(() => {
    if (errorRowCount === 0 && errorsOnly) {
      setErrorsOnly(false);
    }
  }, [errorRowCount, errorsOnly]);

  const removeSelectedRows = () => {
    if (selectedRowKeys.length === 0) {
      return;
    }
    const removeKeys = new Set(selectedRowKeys.map(String));
    setRows((current) =>
      revalidate(current.filter((row) => !removeKeys.has(row.key))),
    );
    setServerBucketByKey((current) => {
      const next: Record<string, ServerBucket> = {};
      for (const [key, bucketValue] of Object.entries(current)) {
        if (!removeKeys.has(key)) {
          next[key] = bucketValue;
        }
      }
      return next;
    });
    setSelectedRowKeys([]);
    setPage(1);
    setDirty(true);
  };

  const didInitialCheckRef = useRef(false);
  useEffect(() => {
    if (didInitialCheckRef.current || rows.length === 0) {
      return;
    }
    didInitialCheckRef.current = true;
    void runCheck();
    // Initial load only — field edits must not re-check until "Check again".
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional one-shot
  }, []);

  const onImport = useCallback(async () => {
    const toImport = importableReadyRows;
    if (toImport.length === 0) {
      showToast({
        message: t('meetingAttendancePanel.import.noValidRows'),
        severity: 'warning',
      });
      return;
    }

    const confirmed = await confirmDialog({
      title: t('meetingAttendancePanel.import.confirmTitle'),
      message: t('meetingAttendancePanel.import.confirmMessage', {
        count: toImport.length,
      }),
      okText: t('meetingAttendancePanel.import.confirmOk'),
      cancelText: t('common.cancel'),
    });
    if (!confirmed) {
      return;
    }

    setImporting(true);
    try {
      const result = await importMeetingAttendanceRequest({
        meetingId,
        rows: toImport.map((row) => ({
          focalNo: row.focalNo,
          remark: row.remark || null,
        })),
      });

      const failureByFocal = new Map(
        result.results
          .filter((row) => !row.ok)
          .map((row) => [row.focalNo, row.error ?? '']),
      );
      const successFocals = new Set(
        result.results.filter((row) => row.ok).map((row) => row.focalNo),
      );

      if (result.imported > 0) {
        showToast({
          message: t('meetingAttendancePanel.import.importSuccess', {
            count: result.imported,
          }),
          severity: 'success',
        });
      }
      if (result.failed > 0) {
        showToast({
          message: t('meetingAttendancePanel.import.importPartialFailed', {
            count: result.failed,
          }),
          severity: 'error',
        });
      }

      const remaining = rows
        .filter((row) => !successFocals.has(row.focalNo))
        .map((row) =>
          failureByFocal.has(row.focalNo)
            ? {
                ...row,
                importError:
                  failureByFocal.get(row.focalNo) ||
                  t('meetingAttendancePanel.import.rowFailed'),
              }
            : row,
        );

      if (remaining.length === 0) {
        navigate(`/meeting/${meetingId}/attendance`);
        return;
      }

      setRows(revalidate(remaining));
      setServerBucketByKey((current) => {
        const next: Record<string, ServerBucket> = {};
        for (const row of remaining) {
          if (current[row.key]) {
            next[row.key] = current[row.key];
          }
        }
        return next;
      });
      setSelectedRowKeys((keys) =>
        keys.filter((key) => remaining.some((row) => row.key === String(key))),
      );
      setPage(1);
      setBucket((current) => {
        if (current !== 'ready') {
          return current;
        }
        const stillHasReady = remaining.some(
          (row) => serverBucketByKey[row.key] !== 'duplicate',
        );
        return stillHasReady ? 'ready' : 'duplicate';
      });
      setDirty(true);
    } catch (error) {
      showToast({
        message:
          error instanceof Error
            ? error.message
            : t('meetingAttendancePanel.import.checkFailed'),
        severity: 'error',
      });
    } finally {
      setImporting(false);
    }
  }, [
    confirmDialog,
    importableReadyRows,
    meetingId,
    navigate,
    revalidate,
    rows,
    serverBucketByKey,
    showToast,
    t,
  ]);

  const busy = checking || importing;

  const rowSelection: TableRowSelection<AttendanceImportRow> = {
    selectedRowKeys,
    onChange: (keys) => setSelectedRowKeys(keys),
    getCheckboxProps: () => ({ disabled: busy }),
    columnWidth: 48,
  };

  const columns: ColumnsType<AttendanceImportRow> = [
    {
      title: '#',
      key: 'index',
      width: 56,
      render: (_value, _row, index) => (page - 1) * pageSize + index + 1,
    },
    {
      title: t('meetingAttendancePanel.import.columns.title'),
      dataIndex: 'title',
      width: 120,
      onCell: (row) => {
        const name = row.title.trim();
        const unmatched =
          titlesLoaded && Boolean(name) && !titleNameSet.has(name);
        return errorCellProps(Boolean(row.errors.title) || unmatched);
      },
      render: (_value, row) => {
        const name = row.title.trim();
        const unmatched =
          titlesLoaded && Boolean(name) && !titleNameSet.has(name);
        return (
          <TitleSelectCell
            value={row.title}
            unmatched={unmatched}
            errorDetail={
              row.errors.title ||
              t('meetingAttendancePanel.import.titleNotFound', { name })
            }
            options={titleOptions}
            loading={titlesLoading}
            disabled={busy}
            placeholder={t('meetingAttendancePanel.import.columns.title')}
            onChange={(next) => updateField(row.key, 'title', next)}
          />
        );
      },
    },
    {
      title: t('meetingAttendancePanel.import.columns.name'),
      dataIndex: 'name',
      width: 220,
      onCell: (row) => errorCellProps(Boolean(row.errors.name)),
      render: (_value, row) => (
        <ErrorCell
          value={row.name}
          error={row.errors.name}
          disabled={busy}
          maxLength={255}
          onChange={(value) => updateField(row.key, 'name', value)}
        />
      ),
    },
    {
      title: t('meetingAttendancePanel.import.columns.focalNo'),
      dataIndex: 'focalNo',
      width: 140,
      onCell: (row) => errorCellProps(Boolean(row.errors.focalNo)),
      render: (_value, row) => (
        <ErrorCell
          value={row.focalNo}
          error={row.errors.focalNo}
          disabled={busy}
          maxLength={FOCAL_NO_MAX_LENGTH}
          onChange={(value) =>
            updateField(row.key, 'focalNo', normalizeFocalNo(value))
          }
        />
      ),
    },
    {
      title: t('meetingAttendancePanel.import.columns.remark'),
      dataIndex: 'remark',
      onCell: (row) => errorCellProps(Boolean(row.errors.remark)),
      render: (_value, row) => (
        <ErrorCell
          value={row.remark}
          error={row.errors.remark}
          disabled={busy}
          maxLength={512}
          onChange={(value) => updateField(row.key, 'remark', value)}
        />
      ),
    },
    {
      title: t('meetingAttendancePanel.import.status'),
      key: 'status',
      width: 140,
      render: (_value, row) => {
        const valid = isAttendanceImportRowValid(row);
        const isDuplicate = serverBucketByKey[row.key] === 'duplicate';
        const tooltip = buildStatusErrorTooltip(row);
        const tag = isDuplicate ? (
          <Tag icon={<WarningOutlined />} color='warning'>
            {t('meetingAttendancePanel.import.filterDuplicate')}
          </Tag>
        ) : !valid ? (
          <Tag icon={<WarningOutlined />} color='error'>
            {t('meetingAttendancePanel.import.filterInvalid')}
          </Tag>
        ) : (
          <Tag icon={<CheckCircleOutlined />} color='success'>
            {t('meetingAttendancePanel.import.filterReady')}
          </Tag>
        );
        return tooltip ? <Tooltip title={tooltip}>{tag}</Tooltip> : tag;
      },
    },
  ];

  if (!incoming) {
    return (
      <Navigate to={`/meeting/${meetingId}/attendance-import`} replace />
    );
  }

  return (
    <div>
      <Flex
        wrap
        gap={8}
        justify='space-between'
        align='center'
        style={{ marginBottom: 16 }}
      >
        <div>
          <Typography.Title level={5} style={{ margin: 0 }}>
            {t('meetingAttendancePanel.import.checkServerTitle')}
          </Typography.Title>
          <Typography.Text type='secondary' style={{ fontSize: 13 }}>
            {t('meetingAttendancePanel.import.checkServerSubtitle', {
              duplicateCount: classified.duplicateRows.length,
            })}
            {fileName ? ` · ${fileName}` : null}
          </Typography.Text>
        </div>
        <Space wrap>
          <Button
            icon={<ReloadOutlined />}
            loading={checking}
            disabled={busy || rows.length === 0 || !dirty}
            onClick={() => void runCheck()}
          >
            {t('meetingAttendancePanel.import.checkServerAgain')}
          </Button>
          <Button
            type='primary'
            icon={<ImportOutlined />}
            loading={importing}
            disabled={busy || importCount === 0 || !checkedOnce || dirty}
            onClick={() => void onImport()}
          >
            {t('meetingAttendancePanel.import.importAction', {
              count: importCount,
            })}
          </Button>
        </Space>
      </Flex>

      {checkError ? (
        <Alert
          type='error'
          showIcon
          message={checkError}
          style={{ marginBottom: 12 }}
        />
      ) : null}

      {checking && !checkedOnce ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
          <Spin />
        </div>
      ) : (
        <>
          <Flex
            wrap
            gap={12}
            align='center'
            justify='space-between'
            style={{ marginBottom: 12 }}
          >
            <Flex wrap gap={12} align='center'>
              <Segmented
                value={bucket}
                options={[
                  {
                    label: `${t('meetingAttendancePanel.import.filterReady')} (${classified.readyRows.length})`,
                    value: 'ready',
                  },
                  {
                    label: `${t('meetingAttendancePanel.import.filterDuplicate')} (${classified.duplicateRows.length})`,
                    value: 'duplicate',
                  },
                ]}
                onChange={(value) => {
                  setBucket(value as ServerBucket);
                  setSelectedRowKeys([]);
                  setErrorsOnly(false);
                  setPage(1);
                }}
              />
              <Typography.Text type='secondary' style={{ fontSize: 13 }}>
                {t('meetingAttendancePanel.import.checkServerHint')}
              </Typography.Text>
            </Flex>
            {errorRowCount > 0 ? (
              <Checkbox
                checked={errorsOnly}
                disabled={busy}
                onChange={(event) => {
                  setErrorsOnly(event.target.checked);
                  setSelectedRowKeys([]);
                  setPage(1);
                }}
              >
                {t('meetingAttendancePanel.import.checkServerErrorsOnly')} (
                {errorRowCount})
              </Checkbox>
            ) : null}
          </Flex>

          {selectedRowKeys.length > 0 ? (
            <Flex gap={8} align='center' style={{ marginBottom: 12 }}>
              <Typography.Text>
                {t('meetingAttendancePanel.import.selectedCount', {
                  count: selectedRowKeys.length,
                })}
              </Typography.Text>
              <Button danger disabled={busy} onClick={removeSelectedRows}>
                {t('meetingAttendancePanel.import.removeSelected', {
                  count: selectedRowKeys.length,
                })}
              </Button>
              <Button
                disabled={busy}
                onClick={() => setSelectedRowKeys([])}
              >
                {t('meetingAttendancePanel.import.clearSelection')}
              </Button>
            </Flex>
          ) : null}

          <Table<AttendanceImportRow>
            className='meeting-attendance-import-check-server-table'
            rowKey='key'
            size='small'
            columns={columns}
            dataSource={filteredRows}
            rowSelection={rowSelection}
            loading={checking}
            pagination={{
              current: page,
              pageSize,
              showSizeChanger: true,
              pageSizeOptions: [50, 100, 200],
              onChange: (nextPage, nextSize) => {
                setPage(nextPage);
                setPageSize(nextSize);
              },
              showTotal: (count) =>
                t('meetingAttendancePanel.import.filteredTotal', { count }),
            }}
            scroll={{ x: 'max-content' }}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={t('meetingAttendancePanel.import.emptyFilter')}
                />
              ),
            }}
          />
        </>
      )}

      <style>{`
        .meeting-attendance-import-check-server-table td.employee-import-cell-invalid {
          background: ${token.colorErrorBg} !important;
        }
      `}</style>
    </div>
  );
}
