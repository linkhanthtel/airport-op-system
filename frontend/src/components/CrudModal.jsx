import Modal from './Modal'
import EntityForm from './EntityForm'

/** Modal + form wired to useResourceMutations() save (and optional remove) mutations. */
export default function CrudModal({ entityName, editing, onClose, fields, save, initial, remove }) {
  const open = editing !== null
  const isEdit = !!editing?.id
  const submit = (data) =>
    save.mutate({ id: editing?.id, data }, { onSuccess: onClose })

  return (
    <Modal title={`${isEdit ? 'Edit' : 'New'} ${entityName}`} open={open} onClose={onClose}>
      {open && (
        <EntityForm
          key={editing?.id ?? 'new'}
          fields={fields}
          initial={isEdit ? editing : initial}
          onSubmit={submit}
          onCancel={onClose}
          onDelete={
            isEdit && remove
              ? () => confirm(`Delete this ${entityName}?`) && remove.mutate(editing.id, { onSuccess: onClose })
              : undefined
          }
          busy={save.isPending}
          error={save.error}
          submitLabel={isEdit ? 'Save changes' : `Create ${entityName}`}
        />
      )}
    </Modal>
  )
}
