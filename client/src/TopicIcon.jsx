const icons = import.meta.glob('./icons/*.svg', { eager: true, import: 'default' });
export default function TopicIcon({ id, size = 44 }) {
    return <img className="topic-icon" alt="" width={size} height={size} src={icons[`./icons/${id}.svg`]} />;
}
