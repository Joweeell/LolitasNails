export default function ServiceCard({ service, icon, selected, onSelect }) {
  return (
    <button
      className={`service-card${selected ? ' selected' : ''}`}
      onClick={onSelect}
      type="button"
      aria-pressed={selected}
    >
      <div className="service-check"><i className="ti ti-check" /></div>
      <div className="service-icon"><i className={`ti ${icon}`} aria-hidden="true" /></div>
      <div className="service-name">{service.nombre}</div>
      <div className="service-desc">{service.descripcion || ''}</div>
      <div className="service-footer">
        <div className="service-price">{service.precio}</div>
        <div className="service-duration"><i className="ti ti-clock" aria-hidden="true" /> {service.duracion}</div>
      </div>
    </button>
  );
}
