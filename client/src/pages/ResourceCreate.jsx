import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ResourceForm from '../components/forms/ResourceForm';
import { Card, Field, PageHeader } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { useApi } from '../hooks/useApi';
import http from '../services/api';
import { RESOURCES } from '../utils/resources';

export default function ResourceCreate({ type }) {
  const config = RESOURCES[type];
  const navigate = useNavigate();
  const notify = useToast();
  const drafts = useApi('/handovers?status=draft&mine=outgoing');
  const draft = drafts.data?.[0];
  const [link, setLink] = useState(true);

  async function create(values) {
    const { data } = await http.post(config.path, { ...values, handoverId: draft && link ? draft._id : null });
    notify(`${config.title.slice(0, -1)} created`);
    navigate(`${config.path}/${data._id}`);
  }

  return (
    <>
      <PageHeader title={`New ${config.singular}`} />
      <Card className="max-w-3xl">
        <ResourceForm
          fields={config.fields}
          submitLabel={`Create ${config.singular}`}
          onSubmit={create}
          extra={draft && (
            <Field label="Handover" className="sm:col-span-2">
              <span className="flex items-center gap-2">
                <input type="checkbox" checked={link} onChange={(e) => setLink(e.target.checked)} />
                Add to my draft “{draft.shiftName}”
              </span>
            </Field>
          )}
        />
      </Card>
    </>
  );
}
