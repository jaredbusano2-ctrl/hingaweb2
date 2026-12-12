// Fig 32 · add or edit a resource and its attribute tags (2.1.5.3.3, 2.2.2.4; Table 18; D-07;
// P09-D12..D14). The four values are the resource vector used by rank-resources (Phase 06).
// Phase 15: the administrator drafts and tags; only the guidance office publishes (publish_resource).
// This page shows who approved it. Saving a change to a published resource sends it back to the
// office (the database clears the approval), and "Take down" unpublishes it at once.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, Info } from 'lucide-react';
import { t } from '../../copy/index.js';
import { CRITERIA } from '../../config/vocabulary.js';
import { FIELD_MAX } from '../../config/field-sizes.js';
import { supabase } from '../../lib/supabase.js';
import { formatDate } from '../../lib/format.js';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  SegmentedControl,
  Skeleton,
  TextInput,
} from '../../components/ui/index.js';
import { FormMessage } from '../auth/AuthCard.jsx';
import { validAttributes } from './adminHelpers.js';

const LEVELS = [0, 1, 2, 3, 4, 5].map((v) => ({ value: v, label: String(v) }));
const EMPTY = {
  title: '',
  url: '',
  attributes: { school_work: 0, home_family: 0, future: 0, managing: 0 },
};

export function ResourceEditPage() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState(0);
  const key = `${id ?? 'new'}|${attempt}`;
  const [state, setState] = useState({ key: null, status: 'loading', approval: null });
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [dialog, setDialog] = useState(null); // 'delete' | 'takeDown' | null

  useEffect(() => {
    let active = true;
    const load = isNew
      ? Promise.resolve({ data: { ...EMPTY, verified_at: null }, error: null })
      : supabase
          .from('resources')
          .select('id, title, url, attributes, verified_at, staff_accounts(display_name)')
          .eq('id', id)
          .maybeSingle();
    load.then((res) => {
      if (!active) return;
      if (res.error) return setState({ key, status: 'error', approval: null });
      if (!res.data) return setState({ key, status: 'notFound', approval: null });
      const { title, url, attributes, verified_at, staff_accounts } = res.data;
      setForm({ title, url: url ?? '', attributes });
      setState({
        key,
        status: 'ready',
        approval: verified_at
          ? { at: verified_at, name: staff_accounts?.display_name ?? '' }
          : null,
      });
    });
    return () => {
      active = false;
    };
  }, [id, isNew, key]);

  const status = state.key === key ? state.status : 'loading';
  const k = (x, v) => t(`admin.resourceEdit.${x}`, v);
  const setAttr = (attr, value) =>
    setForm((f) => ({ ...f, attributes: { ...f.attributes, [attr]: value } }));

  const save = async () => {
    const next = {};
    const title = form.title.trim();
    const url = form.url.trim();
    if (title.length < 2 || title.length > FIELD_MAX.resourceTitle) next.title = k('titleError');
    if (url && !/^https:\/\/\S+$/i.test(url)) next.url = k('urlError');
    // Dec 2026 (12 December): resources.url is VARCHAR(500). Checked here rather than with maxLength,
    // which would cut a pasted link short without saying so.
    else if (url.length > FIELD_MAX.resourceUrl)
      next.url = k('urlTooLong', { max: FIELD_MAX.resourceUrl });
    if (!validAttributes(form.attributes)) next.attributes = k('attributesError');
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    setError('');
    const row = { title, url: url || null, attributes: form.attributes };
    const q = isNew
      ? supabase.from('resources').insert(row)
      : supabase.from('resources').update(row).eq('id', id);
    const { data, error: e } = await q.select('id').single();
    setSaving(false);
    if (e || !data) return setError(k('failed'));
    navigate('/admin/resources', { replace: true });
  };

  const back = (
    <Link
      to="/admin/resources"
      className="inline-flex min-h-11 items-center gap-2 text-[15px] text-ink"
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      {k('back')}
    </Link>
  );
  if (status === 'loading')
    return (
      <div className="flex flex-col gap-4">
        {back}
        <Skeleton lines={8} />
      </div>
    );
  if (status === 'error')
    return (
      <div className="flex flex-col gap-4">
        {back}
        <ErrorState onRetry={() => setAttempt((n) => n + 1)} />
      </div>
    );
  if (status === 'notFound')
    return (
      <div className="flex flex-col gap-4">
        {back}
        <EmptyState title={k('notFound')} />
      </div>
    );

  const vector = CRITERIA.map((c) => form.attributes[c.attribute]).join(', ');
  const approval = state.approval;
  return (
    <div className="mx-auto flex w-full max-w-[840px] flex-col gap-6">
      {back}
      <h1 className="text-[28px] font-semibold leading-9 text-ink">
        {isNew ? k('newTitle') : k('editTitle')}
      </h1>

      <Card className="flex flex-col gap-4">
        <Field id="res-title" label={k('title')} error={errors.title}>
          <TextInput
            value={form.title}
            maxLength={FIELD_MAX.resourceTitle}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
          />
        </Field>
        <Field id="res-url" label={k('url')} hint={k('urlHint')} error={errors.url}>
          <TextInput
            type="url"
            value={form.url}
            onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
          />
        </Field>
      </Card>

      <Card className="flex flex-col gap-4">
        <div>
          <h2 className="text-[17px] font-semibold text-ink">{k('attributesTitle')}</h2>
          <p className="mt-1 text-[14px] text-ink-muted">{k('attributesLead')}</p>
        </div>
        {CRITERIA.map((c) => (
          <div
            key={c.attribute}
            className="flex flex-col gap-2 rounded-control bg-surface-muted p-3 md:flex-row md:items-center md:justify-between"
          >
            <div>
              <p id={`attr-${c.attribute}`} className="font-semibold text-ink">
                {c.studentLabel}
              </p>
              <p className="text-[13px] text-ink-muted">{k(`attributeHints.${c.attribute}`)}</p>
            </div>
            <SegmentedControl
              label={c.studentLabel}
              options={LEVELS}
              value={form.attributes[c.attribute]}
              onChange={(v) => setAttr(c.attribute, v)}
            />
          </div>
        ))}
        <div className="flex flex-col gap-1 text-[13px] text-ink-muted sm:flex-row sm:justify-between">
          <span className="font-semibold text-ink">{k('vector', { values: vector })}</span>
          <span>{k('scale')}</span>
        </div>
        {errors.attributes && (
          <p role="alert" className="text-[13px] font-semibold text-ink">
            {errors.attributes}
          </p>
        )}
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="text-[17px] font-semibold text-ink">{k('statusTitle')}</h2>
        <p className="text-[15px] text-ink">
          {approval
            ? k('statusPublished', { name: approval.name, date: formatDate(approval.at) })
            : k('statusDraft')}
        </p>
        {approval && <p className="text-[13px] text-ink-muted">{k('editPublishedNote')}</p>}
        {!approval && !form.url.trim() && (
          <p className="text-[13px] text-ink-muted">{k('needsLink')}</p>
        )}
        {approval && (
          <Button variant="outline" className="self-start" onClick={() => setDialog('takeDown')}>
            {k('takeDown')}
          </Button>
        )}
      </Card>

      <FormMessage>{error}</FormMessage>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button onClick={save} loading={saving}>
            {k('save')}
          </Button>
          <Button variant="outline" onClick={() => navigate('/admin/resources')}>
            {k('cancel')}
          </Button>
        </div>
        {!isNew && (
          <Button variant="ghost" onClick={() => setDialog('delete')}>
            {k('delete')}
          </Button>
        )}
      </div>
      <p className="flex items-start gap-2 rounded-control bg-blush p-3 text-[14px] text-ink">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {k('rankNote')}
      </p>

      {dialog === 'delete' && (
        <ConfirmDialog
          prefix="delete"
          run={() => supabase.from('resources').delete().eq('id', id).select('id')}
          onClose={() => setDialog(null)}
          onDone={() => navigate('/admin/resources', { replace: true })}
        />
      )}
      {dialog === 'takeDown' && (
        <ConfirmDialog
          prefix="takeDown"
          run={() => supabase.rpc('unpublish_resource', { p_resource_id: id })}
          onClose={() => setDialog(null)}
          onDone={() => {
            setDialog(null);
            setAttempt((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}

/** Delete or take down, after asking. run() resolves to a Supabase result. */
function ConfirmDialog({ prefix, run, onClose, onDone }) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const k = (x) => t(`admin.resourceEdit.${prefix}${x}`);
  const confirm = async () => {
    setSaving(true);
    setError('');
    const { data, error: e } = await run();
    setSaving(false);
    // A delete must report the row it removed; the take-down RPC returns nothing.
    if (e || (prefix === 'delete' && !data?.length)) return setError(k('Failed'));
    onDone();
  };
  return (
    <Dialog open title={k('Title')} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <p className="text-[15px] text-ink">{k('Body')}</p>
        <FormMessage>{error}</FormMessage>
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Button onClick={confirm} loading={saving}>
            {k('Confirm')}
          </Button>
          <Button variant="outline" onClick={onClose}>
            {k('Cancel')}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
