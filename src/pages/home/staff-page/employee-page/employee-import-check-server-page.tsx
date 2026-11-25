import {
  ArrowLeftOutlined,
  DeleteOutlined,
  ExclamationCircleFilled,
  ImportOutlined,
  ReloadOutlined,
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
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  createEmployeeRequest,
  findExistingEmployeeFocalNosRequest,
} from '../../../../handlers/employee.handler';
import {
  listPositionsRequest,
  type Position,
} from '../../../../handlers/position.handler';
import {
  listTitlesRequest,
  type Title,
} from '../../../../handlers/title.handler';
import {
  listTownshipsRequest,
  type Township,
} from '../../../../handlers/township.handler';
import { useDialog } from '../../../../providers/dialog.provider';
import { useI18n } from '../../../../providers/i18n.provider';
import {
  RibbonTitle,
  useSetRibbon,
} from '../../../../providers/ribbon.provider';
import { useToast } from '../../../../providers/toast.provider';
import {
  EMPLOYEE_GENDERS,
  FOCAL_NO_MAX_LENGTH,
  isEmployeeImportRowValid,
  normalizeFocalNo,
  toCreateEmployeeInput,
  validateEmployeeImportRows,
  type EmployeeImportColumn,
  type EmployeeImportMessages,
  type EmployeeImportRow,
} from './employee-import.tool';

export type EmployeeImportCheckServerState = {
  rows: EmployeeImportRow[];
  fileName?: string | null;
};

type ServerBucket = 'new' | 'existing';

const CELL_CONTROL_STYLE: CSSProperties = {
  width: '100%',
  maxWidth: '100%',
  overflowX: 'auto',
  overflowY: 'hidden',
  whiteSpace: 'nowrap',
  lineHeight: '22px',
  height: 24,
};

function errorCellProps(
  hasError: boolean,
  errorBg?: string,
): { className?: string; style?: CSSProperties } {
  if (!hasError) {
    return {};
  }
  return {
    className: 'employee-import-cell-invalid',
    style: errorBg ? { background: errorBg } : undefined,
  };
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

function MasterNameSelectCell({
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
                  optionFilterProp='label'
                  placeholder={placeholder}
                  style={{ width: '100%' }}
                  popupMatchSelectWidth={false}
                  options={options}
                  loading={loading}
                  disabled={disabled}
                  onChange={(next) => onChange(next)}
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

function isCheckServerState(
  value: unknown,
): value is EmployeeImportCheckServerState {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const rows = (value as EmployeeImportCheckServerState).rows;
  return Array.isArray(rows);
}

function EmployeeImportCheckServerPage() {
  const { t } = useI18n();
  const { token } = theme.useToken();
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();
  const { confirmDialog } = useDialog();

  const contentHolderStyle = {
    width: '100%' as const,
    minWidth: 0,
    padding: token.paddingLG,
    borderRadius: token.borderRadiusLG,
    background: token.colorBgContainer,
  };

  const incoming = isCheckServerState(location.state) ? location.state : null;
  const [rows, setRows] = useState<EmployeeImportRow[]>(() =>
    (incoming?.rows ?? []).filter(Boolean),
  );
  const fileName = incoming?.fileName ?? null;

  const [checking, setChecking] = useState(false);
  const [importing, setImporting] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  /** Frozen at last Check again — not recomputed on field edits. */
  const [serverBucketByKey, setServerBucketByKey] = useState<
    Record<string, ServerBucket>
  >({});
  const [checkedOnce, setCheckedOnce] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [bucket, setBucket] = useState<ServerBucket>('new');
  const [errorsOnly, setErrorsOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [positionsLoading, setPositionsLoading] = useState(true);
  const [positionsLoaded, setPositionsLoaded] = useState(false);
  const [townships, setTownships] = useState<Township[]>([]);
  const [townshipsLoading, setTownshipsLoading] = useState(true);
  const [townshipsLoaded, setTownshipsLoaded] = useState(false);
  const [titles, setTitles] = useState<Title[]>([]);
  const [titlesLoading, setTitlesLoading] = useState(true);
  const [titlesLoaded, setTitlesLoaded] = useState(false);

  const messages = useMemo<EmployeeImportMessages>(
    () => ({
      displayNameRequired: t('employeePage.validation.displayNameRequired'),
      focalNoRequired: t('employeePage.validation.focalNoRequired'),
      focalNoPattern: t('employeePage.validation.focalNoPattern'),
      focalNoMaxLength: t('employeePage.validation.focalNoMaxLength'),
      focalNoDuplicateFile: t('employeePage.import.focalNoDuplicateFile'),
      focalNoDuplicateDb: t('employeePage.import.focalNoDuplicateDb'),
      focalNoHeadOfficePrefix: t(
        'employeePage.validation.focalNoHeadOfficePrefix',
      ),
      genderRequired: t('employeePage.validation.genderRequired'),
      genderInvalid: t('employeePage.validation.genderInvalid'),
      townshipNameRequired: t('employeePage.validation.townshipNameRequired'),
      positionRequired: t('employeePage.validation.positionRequired'),
      experienceRequired: t('employeePage.validation.experienceRequired'),
      emailInvalid: t('employeePage.import.emailInvalid'),
      dateInvalid: t('employeePage.import.dateInvalid'),
    }),
    [t],
  );

  const positionNameSet = useMemo(
    () => new Set(positions.map((position) => position.name)),
    [positions],
  );

  const positionOptions = useMemo(
    () =>
      positions.map((position) => ({
        value: position.name,
        label: position.name,
      })),
    [positions],
  );

  const townshipNameSet = useMemo(
    () => new Set(townships.map((township) => township.name)),
    [townships],
  );

  const townshipOptions = useMemo(
    () =>
      townships.map((township) => ({
        value: township.name,
        label: township.name,
      })),
    [townships],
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

  const applyPositionMatchErrors = useCallback(
    (nextRows: EmployeeImportRow[]) => {
      if (!positionsLoaded) {
        return nextRows;
      }
      return nextRows.map((row) => {
        const name = row.position.trim();
        if (!name) {
          return row;
        }
        const errors = { ...row.errors };
        if (!positionNameSet.has(name)) {
          errors.position = t('employeePage.import.positionNotFound', {
            name,
          });
        } else {
          delete errors.position;
        }
        return { ...row, errors };
      });
    },
    [positionNameSet, positionsLoaded, t],
  );

  const applyTownshipMatchErrors = useCallback(
    (nextRows: EmployeeImportRow[]) => {
      if (!townshipsLoaded) {
        return nextRows;
      }
      return nextRows.map((row) => {
        const name = row.townshipName.trim();
        if (!name) {
          const errors = { ...row.errors };
          delete errors.townshipName;
          return { ...row, errors };
        }
        const errors = { ...row.errors };
        if (!townshipNameSet.has(name)) {
          errors.townshipName = t('employeePage.import.townshipNotFound', {
            name,
          });
        } else {
          delete errors.townshipName;
        }
        return { ...row, errors };
      });
    },
    [townshipNameSet, townshipsLoaded, t],
  );

  const applyTitleMatchErrors = useCallback(
    (nextRows: EmployeeImportRow[]) => {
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
          errors.title = t('employeePage.import.titleNotFound', { name });
        } else {
          delete errors.title;
        }
        return { ...row, errors };
      });
    },
    [titleNameSet, titlesLoaded, t],
  );

  const revalidate = useCallback(
    (nextRows: EmployeeImportRow[]) =>
      applyTitleMatchErrors(
        applyTownshipMatchErrors(
          applyPositionMatchErrors(
            validateEmployeeImportRows(nextRows, messages),
          ),
        ),
      ),
    [
      applyPositionMatchErrors,
      applyTitleMatchErrors,
      applyTownshipMatchErrors,
      messages,
    ],
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setPositionsLoading(true);
      try {
        const result = await listPositionsRequest({
          page: 1,
          limit: 500,
          active: true,
        });
        if (!cancelled) {
          setPositions(result.items);
          setPositionsLoaded(true);
        }
      } catch {
        if (!cancelled) {
          setPositions([]);
          setPositionsLoaded(true);
        }
      } finally {
        if (!cancelled) {
          setPositionsLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setTownshipsLoading(true);
      try {
        const result = await listTownshipsRequest({
          page: 1,
          limit: 500,
          active: true,
        });
        if (!cancelled) {
          setTownships(result.items);
          setTownshipsLoaded(true);
        }
      } catch {
        if (!cancelled) {
          setTownships([]);
          setTownshipsLoaded(true);
        }
      } finally {
        if (!cancelled) {
          setTownshipsLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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
    field: EmployeeImportColumn,
    value: string,
  ) => {
    setRows((current) =>
      revalidate(
        current.map((row) =>
          row.key === key ? { ...row, [field]: value, importError: null } : row,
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
      const focalNos = rows
        .map((row) => normalizeFocalNo(row.focalNo))
        .filter(Boolean);
      const existing = await findExistingEmployeeFocalNosRequest(focalNos);
      const existingSet = new Set(existing);
      const nextBuckets: Record<string, ServerBucket> = {};
      for (const row of rows) {
        const focalNo = normalizeFocalNo(row.focalNo);
        nextBuckets[row.key] =
          focalNo && existingSet.has(focalNo) ? 'existing' : 'new';
      }
      setServerBucketByKey(nextBuckets);
      setCheckedOnce(true);
      setDirty(false);
      setPage(1);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : t('employeePage.import.checkDuplicatesFailed');
      setCheckError(message);
      showToast({ message, severity: 'error' });
    } finally {
      setChecking(false);
    }
  }, [rows, showToast, t]);

  const classified = useMemo(() => {
    const nextNew: EmployeeImportRow[] = [];
    const nextExisting: EmployeeImportRow[] = [];
    for (const row of rows) {
      if (serverBucketByKey[row.key] === 'existing') {
        nextExisting.push(row);
      } else {
        nextNew.push(row);
      }
    }
    return { newRows: nextNew, existingRows: nextExisting };
  }, [rows, serverBucketByKey]);

  const bucketRows =
    bucket === 'new' ? classified.newRows : classified.existingRows;

  const errorRowCount = useMemo(
    () => bucketRows.filter((row) => !isEmployeeImportRowValid(row)).length,
    [bucketRows],
  );

  const filteredRows = useMemo(() => {
    if (!errorsOnly) {
      return bucketRows;
    }
    return bucketRows.filter((row) => !isEmployeeImportRowValid(row));
  }, [bucketRows, errorsOnly]);

  const importableNewRows = useMemo(
    () => classified.newRows.filter((row) => isEmployeeImportRowValid(row)),
    [classified.newRows],
  );
  const importCount = importableNewRows.length;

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
    const toImport = importableNewRows;
    if (toImport.length === 0) {
      showToast({
        message: t('employeePage.import.noValidRows'),
        severity: 'warning',
      });
      return;
    }

    const confirmed = await confirmDialog({
      title: t('employeePage.import.confirmTitle'),
      message: t('employeePage.import.confirmMessage', {
        count: toImport.length,
      }),
      okText: t('employeePage.import.confirmOk'),
      cancelText: t('common.cancel'),
    });
    if (!confirmed) {
      return;
    }

    setImporting(true);
    try {
      const successKeys = new Set<string>();
      const failureMap = new Map<string, string>();

      for (const row of toImport) {
        try {
          await createEmployeeRequest(toCreateEmployeeInput(row));
          successKeys.add(row.key);
        } catch (error) {
          failureMap.set(
            row.key,
            error instanceof Error
              ? error.message
              : t('employeePage.import.rowFailed'),
          );
        }
      }

      if (successKeys.size > 0) {
        showToast({
          message: t('employeePage.import.importSuccess', {
            count: successKeys.size,
          }),
          severity: 'success',
        });
      }
      if (failureMap.size > 0) {
        showToast({
          message: t('employeePage.import.importPartialFailed', {
            count: failureMap.size,
          }),
          severity: 'error',
        });
      }

      const remaining = rows
        .filter((row) => !successKeys.has(row.key))
        .map((row) =>
          failureMap.has(row.key)
            ? { ...row, importError: failureMap.get(row.key) ?? null }
            : row,
        );

      if (remaining.length === 0) {
        navigate('/staff/employee');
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
        if (current !== 'new') {
          return current;
        }
        const stillHasNew = remaining.some(
          (row) => serverBucketByKey[row.key] !== 'existing',
        );
        return stillHasNew ? 'new' : 'existing';
      });
    } finally {
      setImporting(false);
    }
  }, [
    confirmDialog,
    importableNewRows,
    navigate,
    revalidate,
    rows,
    serverBucketByKey,
    showToast,
    t,
  ]);

  const title = t('employeePage.import.checkServerTitle');
  const description = t('employeePage.import.checkServerDescription');
  const busy = checking || importing;

  const rowSelection: TableRowSelection<EmployeeImportRow> = {
    selectedRowKeys,
    onChange: (keys) => setSelectedRowKeys(keys),
    getCheckboxProps: () => ({ disabled: busy }),
    columnWidth: 48,
  };

  useSetRibbon(
    <>
      <RibbonTitle title={title} description={description} />
      <Space style={{ marginInlineStart: 'auto', flexShrink: 0 }}>
        <Button
          icon={<ReloadOutlined />}
          loading={checking}
          disabled={busy || rows.length === 0 || !dirty}
          onClick={() => void runCheck()}
        >
          {t('employeePage.import.checkServerAgain')}
        </Button>
        <Button
          type='primary'
          icon={<ImportOutlined />}
          loading={importing}
          disabled={busy || importCount === 0 || !checkedOnce || dirty}
          onClick={() => void onImport()}
        >
          {t('employeePage.import.importAction', { count: importCount })}
        </Button>
        <Button disabled={busy} onClick={() => navigate('/staff/employee')}>
          {t('common.close')}
        </Button>
      </Space>
    </>,
    [
      busy,
      checking,
      description,
      dirty,
      importCount,
      importing,
      checkedOnce,
      navigate,
      onImport,
      rows.length,
      runCheck,
      t,
      title,
    ],
  );

  const statusColWidth = useMemo(() => {
    const labels = [
      t('employeePage.import.status'),
      t('employeePage.import.filterNew'),
      t('employeePage.import.filterExisting'),
    ];
    let maxTextPx = 0;
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.font =
          '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';
        for (const label of labels) {
          maxTextPx = Math.max(maxTextPx, ctx.measureText(label).width);
        }
      }
    }
    if (maxTextPx === 0) {
      maxTextPx = Math.max(...labels.map((label) => label.length)) * 9;
    }
    return Math.ceil(maxTextPx) + 44;
  }, [t]);

  const tableScrollX =
    48 +
    56 +
    180 +
    100 +
    120 +
    130 +
    180 +
    240 +
    180 +
    200 +
    140 +
    130 +
    130 +
    160 +
    statusColWidth;

  const columns: ColumnsType<EmployeeImportRow> = [
    {
      title: '#',
      key: 'index',
      width: 56,
      render: (_value, _row, index) => (page - 1) * pageSize + index + 1,
    },
    {
      title: t('employeePage.fields.displayName'),
      dataIndex: 'displayName',
      width: 180,
      onCell: (row) => errorCellProps(Boolean(row.errors.displayName)),
      render: (_value, row) => (
        <ErrorCell
          value={row.displayName}
          error={row.errors.displayName}
          disabled={busy}
          maxLength={255}
          onChange={(next) => updateField(row.key, 'displayName', next)}
        />
      ),
    },
    {
      title: t('employeePage.fields.title'),
      dataIndex: 'title',
      width: 100,
      onCell: (row) => {
        const name = row.title.trim();
        const unmatched =
          titlesLoaded && Boolean(name) && !titleNameSet.has(name);
        return errorCellProps(
          Boolean(row.errors.title) || unmatched,
          token.colorErrorBg,
        );
      },
      render: (_value, row) => {
        const name = row.title.trim();
        const unmatched =
          titlesLoaded && Boolean(name) && !titleNameSet.has(name);
        return (
          <MasterNameSelectCell
            value={row.title}
            unmatched={unmatched}
            errorDetail={
              row.errors.title ||
              t('employeePage.import.titleNotFound', { name })
            }
            options={titleOptions}
            loading={titlesLoading}
            disabled={busy}
            placeholder={t('employeePage.fields.title')}
            onChange={(next) => updateField(row.key, 'title', next)}
          />
        );
      },
    },
    {
      title: t('employeePage.fields.focalNo'),
      dataIndex: 'focalNo',
      width: 120,
      onCell: (row) => errorCellProps(Boolean(row.errors.focalNo)),
      render: (_value, row) => (
        <ErrorCell
          value={row.focalNo}
          error={row.errors.focalNo}
          disabled={busy}
          maxLength={FOCAL_NO_MAX_LENGTH}
          onChange={(next) =>
            updateField(row.key, 'focalNo', next.toUpperCase())
          }
        />
      ),
    },
    {
      title: t('employeePage.fields.gender'),
      dataIndex: 'gender',
      width: 130,
      onCell: (row) => errorCellProps(Boolean(row.errors.gender)),
      render: (_value, row) => {
        const select = (
          <Select
            size='small'
            value={row.gender || undefined}
            status={row.errors.gender ? 'error' : undefined}
            disabled={busy}
            style={CELL_CONTROL_STYLE}
            placeholder={t('employeePage.fields.gender')}
            options={EMPLOYEE_GENDERS.map((value) => ({
              value,
              label: t(`employeePage.gender.${value}`),
            }))}
            onChange={(next) => updateField(row.key, 'gender', next)}
          />
        );
        if (!row.errors.gender) {
          return select;
        }
        return (
          <Tooltip title={row.errors.gender} color='red'>
            <div
              style={{ width: '100%', maxWidth: '100%', overflow: 'hidden' }}
            >
              {select}
            </div>
          </Tooltip>
        );
      },
    },
    {
      title: t('employeePage.fields.townshipName'),
      dataIndex: 'townshipName',
      width: 180,
      onCell: (row) => {
        const name = row.townshipName.trim();
        const unmatched =
          townshipsLoaded && Boolean(name) && !townshipNameSet.has(name);
        return errorCellProps(
          Boolean(row.errors.townshipName) || unmatched,
          token.colorErrorBg,
        );
      },
      render: (_value, row) => {
        const name = row.townshipName.trim();
        const unmatched =
          townshipsLoaded && Boolean(name) && !townshipNameSet.has(name);
        return (
          <MasterNameSelectCell
            value={row.townshipName}
            unmatched={unmatched}
            errorDetail={
              row.errors.townshipName ||
              t('employeePage.import.townshipNotFound', { name })
            }
            options={townshipOptions}
            loading={townshipsLoading}
            disabled={busy}
            placeholder={t('employeePage.fields.townshipName')}
            onChange={(next) => updateField(row.key, 'townshipName', next)}
          />
        );
      },
    },
    {
      title: t('employeePage.fields.position'),
      dataIndex: 'position',
      width: 240,
      onCell: (row) => {
        const name = row.position.trim();
        const unmatched =
          positionsLoaded && Boolean(name) && !positionNameSet.has(name);
        return errorCellProps(
          Boolean(row.errors.position) || unmatched,
          token.colorErrorBg,
        );
      },
      render: (_value, row) => {
        const name = row.position.trim();
        const unmatched =
          positionsLoaded && Boolean(name) && !positionNameSet.has(name);
        return (
          <MasterNameSelectCell
            value={row.position}
            unmatched={unmatched}
            errorDetail={
              row.errors.position ||
              t('employeePage.import.positionNotFound', { name })
            }
            options={positionOptions}
            loading={positionsLoading}
            disabled={busy}
            placeholder={t('employeePage.fields.position')}
            onChange={(next) => updateField(row.key, 'position', next)}
          />
        );
      },
    },
    {
      title: t('employeePage.fields.experience'),
      dataIndex: 'experience',
      width: 180,
      onCell: (row) => errorCellProps(Boolean(row.errors.experience)),
      render: (_value, row) => (
        <ErrorCell
          value={row.experience}
          error={row.errors.experience}
          disabled={busy}
          maxLength={255}
          onChange={(next) => updateField(row.key, 'experience', next)}
        />
      ),
    },
    {
      title: t('employeePage.fields.email'),
      dataIndex: 'email',
      width: 200,
      onCell: (row) => errorCellProps(Boolean(row.errors.email)),
      render: (_value, row) => (
        <ErrorCell
          value={row.email}
          error={row.errors.email}
          disabled={busy}
          maxLength={255}
          onChange={(next) => updateField(row.key, 'email', next)}
        />
      ),
    },
    {
      title: t('employeePage.fields.phone'),
      dataIndex: 'phone',
      width: 140,
      render: (_value, row) => (
        <ErrorCell
          value={row.phone}
          disabled={busy}
          maxLength={32}
          onChange={(next) => updateField(row.key, 'phone', next)}
        />
      ),
    },
    {
      title: t('employeePage.fields.hireDate'),
      dataIndex: 'hireDate',
      width: 130,
      onCell: (row) => errorCellProps(Boolean(row.errors.hireDate)),
      render: (_value, row) => (
        <ErrorCell
          value={row.hireDate}
          error={row.errors.hireDate}
          disabled={busy}
          maxLength={10}
          onChange={(next) => updateField(row.key, 'hireDate', next)}
        />
      ),
    },
    {
      title: t('employeePage.fields.endDate'),
      dataIndex: 'endDate',
      width: 130,
      onCell: (row) => errorCellProps(Boolean(row.errors.endDate)),
      render: (_value, row) => (
        <ErrorCell
          value={row.endDate}
          error={row.errors.endDate}
          disabled={busy}
          maxLength={10}
          onChange={(next) => updateField(row.key, 'endDate', next)}
        />
      ),
    },
    {
      title: t('employeePage.fields.remark'),
      dataIndex: 'remark',
      width: 160,
      render: (_value, row) => (
        <ErrorCell
          value={row.remark}
          disabled={busy}
          maxLength={512}
          onChange={(next) => updateField(row.key, 'remark', next)}
        />
      ),
    },
    {
      title: t('employeePage.import.status'),
      key: 'serverStatus',
      width: statusColWidth,
      fixed: 'right',
      align: 'center',
      className: 'employee-import-check-server-status-col',
      onHeaderCell: () => ({
        style: { whiteSpace: 'nowrap', paddingInline: 8 },
      }),
      onCell: (row) => ({
        style: { whiteSpace: 'nowrap', paddingInline: 8 },
        ...errorCellProps(!isEmployeeImportRowValid(row)),
      }),
      render: (_value, row) => {
        const isExisting = serverBucketByKey[row.key] === 'existing';
        return isExisting ? (
          <Tag color='orange' style={{ marginInline: 0 }}>
            {t('employeePage.import.filterExisting')}
          </Tag>
        ) : (
          <Tag color='blue' style={{ marginInline: 0 }}>
            {t('employeePage.import.filterNew')}
          </Tag>
        );
      },
    },
  ];

  if (rows.length === 0) {
    return (
      <div style={contentHolderStyle}>
        <Flex vertical gap={16}>
          <Alert
            type='warning'
            showIcon
            message={t('employeePage.import.checkServerNoRows')}
          />
          <Button
            type='primary'
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/staff/employee/import')}
          >
            {t('employeePage.import.backToImport')}
          </Button>
        </Flex>
      </div>
    );
  }

  return (
    <div style={contentHolderStyle}>
      <Flex vertical gap={12} style={{ width: '100%', minWidth: 0 }}>
        {checkError ? (
          <Alert
            type='error'
            showIcon
            closable
            message={checkError}
            onClose={() => setCheckError(null)}
          />
        ) : null}

        <Flex justify='space-between' align='center' gap={12} wrap>
          <Segmented
            value={bucket}
            onChange={(value) => {
              setBucket(value as ServerBucket);
              setSelectedRowKeys([]);
              setErrorsOnly(false);
              setPage(1);
            }}
            options={[
              {
                label: `${t('employeePage.import.filterNew')} (${classified.newRows.length})`,
                value: 'new' satisfies ServerBucket,
              },
              {
                label: `${t('employeePage.import.filterExisting')} (${classified.existingRows.length})`,
                value: 'existing' satisfies ServerBucket,
              },
            ]}
          />
          <Flex
            align='center'
            gap={8}
            wrap
            style={{ justifyContent: 'flex-end' }}
          >
            {errorRowCount > 0 ? (
              <Checkbox
                checked={errorsOnly}
                disabled={busy}
                title={t('employeePage.import.checkServerErrorsOnly')}
                onChange={(event) => {
                  setErrorsOnly(event.target.checked);
                  setSelectedRowKeys([]);
                  setPage(1);
                }}
              >
                <Typography.Text type='danger'>
                  {t('employeePage.import.checkServerErrorCount', {
                    count: errorRowCount,
                  })}
                </Typography.Text>
              </Checkbox>
            ) : null}
            <Typography.Text type='secondary'>
              {fileName ? `${fileName} · ` : null}
              {t('employeePage.import.checkServerCorrectCount', {
                count: rows.length,
              })}
              {checkedOnce && !checking
                ? ` · ${t('employeePage.import.checkServerSummary', {
                    newCount: classified.newRows.length,
                    existingCount: classified.existingRows.length,
                  })}`
                : null}
            </Typography.Text>
          </Flex>
        </Flex>

        {selectedRowKeys.length > 0 ? (
          <Flex
            wrap
            gap={8}
            align='center'
            justify='space-between'
            style={{
              padding: `${token.paddingXS}px ${token.paddingSM}px`,
              borderRadius: token.borderRadius,
              background: token.colorFillAlter,
              border: `1px solid ${token.colorBorderSecondary}`,
            }}
          >
            <Typography.Text>
              {t('employeePage.import.selectedCount', {
                count: selectedRowKeys.length,
              })}
            </Typography.Text>
            <Space wrap>
              <Button
                danger
                icon={<DeleteOutlined />}
                disabled={busy}
                onClick={removeSelectedRows}
              >
                {t('employeePage.import.removeSelected', {
                  count: selectedRowKeys.length,
                })}
              </Button>
              <Button disabled={busy} onClick={() => setSelectedRowKeys([])}>
                {t('employeePage.import.clearSelection')}
              </Button>
            </Space>
          </Flex>
        ) : null}

        {checking && !checkedOnce ? (
          <div
            style={{ display: 'flex', justifyContent: 'center', padding: 48 }}
          >
            <Spin />
          </div>
        ) : (
          <Table<EmployeeImportRow>
            rowKey='key'
            size='small'
            className='employee-import-check-server-table'
            loading={busy}
            columns={columns}
            dataSource={filteredRows}
            rowSelection={rowSelection}
            scroll={{ x: tableScrollX }}
            pagination={{
              current: page,
              pageSize,
              total: filteredRows.length,
              showSizeChanger: true,
              pageSizeOptions: [50, 100, 200, 500],
              showTotal: (count) =>
                t('employeePage.import.filteredTotal', { count }),
              onChange: (nextPage, nextPageSize) => {
                setPage(nextPage);
                setPageSize(nextPageSize);
              },
            }}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={t('employeePage.import.emptyFilter')}
                />
              ),
            }}
          />
        )}
      </Flex>
      <style>{`
        .employee-import-check-server-table .ant-table-cell {
          overflow: hidden !important;
          overflow-y: hidden !important;
          white-space: nowrap !important;
          vertical-align: middle !important;
          padding-block: 4px !important;
        }
        .employee-import-check-server-table .ant-table-cell .ant-input,
        .employee-import-check-server-table .ant-table-cell .ant-input-affix-wrapper,
        .employee-import-check-server-table .ant-table-cell .ant-select,
        .employee-import-check-server-table .ant-table-cell .ant-select-selector {
          overflow-y: hidden !important;
          white-space: nowrap !important;
          height: 24px !important;
          line-height: 22px !important;
        }
        .employee-import-check-server-table .ant-table-cell .ant-input {
          overflow-x: auto !important;
        }
        .employee-import-check-server-table td.employee-import-cell-invalid,
        .employee-import-check-server-table td.employee-import-cell-invalid.ant-table-cell-row-hover,
        .employee-import-check-server-table .ant-table-tbody > tr > td.employee-import-cell-invalid {
          background: ${token.colorErrorBg} !important;
        }
        .employee-import-check-server-table .employee-import-check-server-status-col {
          width: ${statusColWidth}px !important;
          min-width: ${statusColWidth}px !important;
          max-width: ${statusColWidth}px !important;
          box-sizing: border-box !important;
        }
      `}</style>
    </div>
  );
}

export default EmployeeImportCheckServerPage;
