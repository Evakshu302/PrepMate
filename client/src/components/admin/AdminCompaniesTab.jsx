import { useCallback, useEffect, useState } from 'react';
import { Building2, EyeOff, ExternalLink, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { getApiErrorMessage } from '../../api/auth';
import { companiesApi } from '../../api/companies';
import Alert from '../ui/Alert';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';
import Input from '../ui/Input';
import Modal from '../ui/Modal';
import Textarea from '../ui/Textarea';
import EmptyState from '../common/EmptyState';
import ErrorState from '../common/ErrorState';
import Skeleton from '../common/Skeleton';

export default function AdminCompaniesTab({ onDataChanged }) {
  const [companies, setCompanies] = useState([]);
  const [searchDraft, setSearchDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [website, setWebsite] = useState('');
  const [logo, setLogo] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadCompanies = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await companiesApi.list({
        includeInactive: 'true',
        limit: 100,
        search: searchQuery || undefined,
      });
      setCompanies(result?.items || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load companies.'));
    } finally {
      setLoading(false);
    }
  }, [searchQuery]);

  useEffect(() => {
    loadCompanies();
  }, [loadCompanies]);

  function openNewModal() {
    setFormError('');
    setEditingCompany(null);
    setName('');
    setSlug('');
    setDescription('');
    setWebsite('');
    setLogo('');
    setIsActive(true);
    setModalOpen(true);
  }

  function openEditModal(company) {
    setFormError('');
    setEditingCompany(company);
    setName(company.name);
    setSlug(company.slug);
    setDescription(company.description || '');
    setWebsite(company.website || '');
    setLogo(company.logo || '');
    setIsActive(company.isActive !== false);
    setModalOpen(true);
  }

  async function handleSave(event) {
    event.preventDefault();
    setFormError('');
    if (!name.trim()) {
      setFormError('Company name is required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        ...(slug.trim() ? { slug: slug.trim().toLowerCase() } : {}),
        description: description.trim(),
        website: website.trim(),
        logo: logo.trim(),
        isActive,
      };
      if (editingCompany) {
        await companiesApi.update(editingCompany.id, payload);
        setActionNotice(`Updated company "${payload.name}".`);
      } else {
        await companiesApi.create(payload);
        setActionNotice(`Added company "${payload.name}".`);
      }
      setModalOpen(false);
      await loadCompanies();
      onDataChanged?.();
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Could not save company.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(company) {
    setActionError('');
    setActionNotice('');
    try {
      const nextActive = company.isActive === false;
      await companiesApi.update(company.id, { isActive: nextActive });
      setActionNotice(`${nextActive ? 'Activated' : 'Hidden'} company "${company.name}".`);
      await loadCompanies();
      onDataChanged?.();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not update company status.'));
    }
  }

  async function handleDelete(company) {
    setActionError('');
    setActionNotice('');
    try {
      await companiesApi.remove(company.id);
      setActionNotice(`Deleted company "${company.name}".`);
      await loadCompanies();
      onDataChanged?.();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not delete company.'));
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Company Directory ({companies.length})</CardTitle>
              <CardDescription>
                Manage hiring companies, career links, descriptions, and active visibility.
              </CardDescription>
            </div>
            <Button size="sm" onClick={openNewModal}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Add company
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setSearchQuery(searchDraft.trim());
            }}
            className="flex flex-wrap gap-3"
          >
            <div className="min-w-[220px] flex-1">
              <Input
                placeholder="Search companies..."
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
                aria-label="Search companies"
              />
            </div>
            <Button type="submit" variant="secondary">
              <Search className="h-4 w-4" aria-hidden="true" /> Search
            </Button>
          </form>
        </CardContent>
      </Card>

      {actionError && <Alert tone="danger">{actionError}</Alert>}
      {actionNotice && <Alert tone="success">{actionNotice}</Alert>}

      {loading ? (
        <Card>
          <CardContent className="space-y-3 py-5">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </CardContent>
        </Card>
      ) : error ? (
        <ErrorState title="Could not load companies" description={error} onRetry={loadCompanies} />
      ) : companies.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <EmptyState
              icon={Building2}
              title="No companies added yet"
              description="Add target companies to organize company-tagged questions and interview experiences."
              action={
                <Button size="sm" onClick={openNewModal}>
                  Add company
                </Button>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="divide-y divide-slate-100 py-2 dark:divide-slate-800">
            {companies.map((company) => (
              <div key={company.id} className="flex flex-wrap items-start justify-between gap-3 py-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{company.name}</span>
                    <Badge tone="gray" size="sm">
                      /{company.slug}
                    </Badge>
                    {company.isActive === false && (
                      <Badge tone="danger" size="sm">
                        <EyeOff className="h-3 w-3" aria-hidden="true" /> Hidden
                      </Badge>
                    )}
                  </div>
                  {company.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                      {company.description}
                    </p>
                  )}
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span>{company.questionCount ?? 0} questions</span>
                    <span>· {company.experienceCount ?? 0} approved experiences</span>
                    {company.website && (
                      <a
                        href={company.website}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-brand-600 hover:underline dark:text-brand-400"
                      >
                        Website <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => openEditModal(company)}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleToggleActive(company)}>
                    {company.isActive === false ? 'Activate' : 'Hide'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDelete(company)}
                    className="text-slate-500 hover:text-danger-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingCompany ? 'Edit Company' : 'Add Company'}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="admin-company-form" size="sm" loading={saving}>
              {editingCompany ? 'Save company' : 'Add company'}
            </Button>
          </div>
        }
      >
        <form id="admin-company-form" onSubmit={handleSave} className="space-y-4">
          {formError && <Alert tone="danger">{formError}</Alert>}
          <Input label="Company name" value={name} onChange={(e) => setName(e.target.value)} required />
          <Input label="Slug (optional)" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="auto-generated" />
          <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          <Input
            label="Careers / Website URL"
            placeholder="https://careers.example.com"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
          <Input
            label="Logo URL"
            placeholder="https://example.com/logo.png"
            value={logo}
            onChange={(e) => setLogo(e.target.value)}
          />
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Active (visible to students)
          </label>
        </form>
      </Modal>
    </div>
  );
}
