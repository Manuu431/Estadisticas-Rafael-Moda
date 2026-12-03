import { Field, useField, useFormikContext } from 'formik';
import * as Yup from 'yup';
import DialogField from './DialogField.jsx';
import DialogShell from './DialogShell.jsx';
import FieldDropdown from './FieldDropdown.jsx';

const MONTH_NAMES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const validationSchema = Yup.object().shape({
    name: Yup.string().required('Escribe el nombre.').min(3, 'El nombre debe tener al menos 3 caracteres.').max(30, 'El nombre no puede tener más de 30 caracteres.'),
    start_day: Yup.number().typeError('Elige el día de inicio.').required('Elige el día de inicio.'),
    start_month: Yup.number().typeError('Elige el mes de inicio.').required('Elige el mes de inicio.'),
    end_day: Yup.number().typeError('Elige el día de fin.').required('Elige el día de fin.'),
    end_month: Yup.number().typeError('Elige el mes de fin.').required('Elige el mes de fin.'),
    first_year: Yup.number()
        .typeError('El año de inicio debe ser un número.')
        .required('Escribe el año de inicio.')
        .min(1975, 'El año de inicio no puede ser anterior a 1975.')
        .max(2100, 'El año de inicio no puede ser posterior a 2100.'),
    last_year: Yup.number()
        .transform((value, original) => (original === '' || original === null ? undefined : value))
        .typeError('El último año debe ser un número.')
        .min(Yup.ref('first_year'), 'El último año no puede ser anterior al año de inicio.')
        .max(2100, 'El último año no puede ser posterior a 2100.')
        .notRequired()
});

const EMPTY = { name: '', first_year: '', repeats: true, last_year: '', start_month: '', start_day: '', end_month: '', end_day: '' };

const getDays = (month) => (month === '' ? [] : Array.from({ length: new Date(2000, month, 0).getDate() }, (_, i) => i + 1));

const payload = (values) => ({ ...values, repeats: values.repeats ? 1 : 0, last_year: values.repeats && values.last_year !== '' ? values.last_year : null });

function DialogSelect({ name, label, placeholder, items, large, disabled, setValue }) {
    const [field, , helpers] = useField(name);
    const options = [{ value: '', label: placeholder }, ...items];
    return (
        <DialogField name={name} label={label} large={large} bare>
            <FieldDropdown
                id={`dialog-${name}`}
                label={label}
                showLabel={false}
                large={large}
                disabled={disabled}
                value={field.value}
                options={options}
                onChange={(value) => {
                    helpers.setTouched(true, false);
                    (setValue ?? helpers.setValue)(value);
                }}
            />
        </DialogField>
    );
}

const MONTH_OPTIONS = MONTH_NAMES.map((month, idx) => ({ value: idx + 1, label: month }));

function MonthField({ name, label, dayName, large, disabled }) {
    const { values, setValues } = useFormikContext();
    // Mes y día se cambian en una sola llamada: con dos seguidas, la validación de la primera se haría con el día viejo.
    return (
        <DialogSelect name={name} label={label} placeholder="Mes" items={MONTH_OPTIONS} large={large} disabled={disabled} setValue={(month) => setValues({ ...values, [name]: month, [dayName]: '' })} />
    );
}

function DayField({ name, label, month, large, disabled }) {
    const days = getDays(month).map((day) => ({ value: day, label: String(day) }));
    return <DialogSelect name={name} label={label} placeholder="Día" items={days} large={large} disabled={disabled} />;
}

function TextField({ name, label, large, readOnly }) {
    return (
        <DialogField name={name} label={label} wide large={large}>
            <Field id={`dialog-${name}`} type="text" name={name} readOnly={readOnly} className={readOnly ? 'is-readonly' : ''} />
        </DialogField>
    );
}

function TypeDialog({ show, onHide, data, mode, type }) {
    const initialValues = mode === 'create'
        ? EMPTY
        : { id: data.id, name: data.name, first_year: data.first_year ?? '', repeats: Boolean(data.repeats), last_year: data.last_year ?? '', start_month: data.start_month, start_day: data.start_day, end_month: data.end_month, end_day: data.end_day };
    return (
        <DialogShell show={show} onHide={onHide} mode={mode} type={type} initialValues={initialValues} validationSchema={validationSchema} payload={payload}>
            {({ values, isMobile, isView }) => (
                <div className="dialog-grid">
                    <TextField name="name" label="Nombre" large={isMobile} readOnly={isView} />
                    <TextField name="first_year" label="Año de inicio" large={isMobile} readOnly={isView} />
                    <div className="dialog-field is-wide">
                        <label className="d-flex align-items-center gap-2">
                            <Field type="checkbox" name="repeats" id="dialog-repeats" disabled={isView} className="m-0 form-check-input" />
                            <span className="m-0 sales-panel-label">Se repite cada año</span>
                        </label>
                        {values.repeats ? null : <p className="m-0 panel-note">Solo se crea la edición del año de inicio (por ejemplo, un aniversario).</p>}
                    </div>
                    {values.repeats ? <TextField name="last_year" label="Último año (opcional)" large={isMobile} readOnly={isView} /> : null}
                    <MonthField name="start_month" label="Mes de inicio" dayName="start_day" large={isMobile} disabled={isView} />
                    <DayField name="start_day" label="Día de inicio" month={values.start_month} large={isMobile} disabled={isView} />
                    <MonthField name="end_month" label="Mes de fin" dayName="end_day" large={isMobile} disabled={isView} />
                    <DayField name="end_day" label="Día de fin" month={values.end_month} large={isMobile} disabled={isView} />
                </div>
            )}
        </DialogShell>
    );
}

export default TypeDialog;