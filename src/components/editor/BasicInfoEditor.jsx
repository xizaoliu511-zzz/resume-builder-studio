const FIELDS = [
  { key: 'name', label: '姓名', placeholder: '请输入姓名' },
  { key: 'gender', label: '性别', placeholder: '男 / 女' },
  { key: 'age', label: '年龄', placeholder: '如 28' },
  { key: 'birthday', label: '出生年月', placeholder: '如 1998-06' },
  { key: 'phone', label: '电话', placeholder: '手机号' },
  { key: 'email', label: '邮箱', placeholder: 'name@example.com' },
  { key: 'location', label: '所在地', placeholder: '如 北京' },
  { key: 'intention', label: '求职意向', placeholder: '如 高级前端工程师' },
  { key: 'website', label: '个人主页', placeholder: 'github.com/xxx' },
];

export default function BasicInfoEditor({ value, onChange }) {
  const handleAvatar = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert('头像文件不能超过 2MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => onChange('avatar', reader.result);
    reader.readAsDataURL(file);
  };

  return (
    <section className="editor-section">
      <div className="section-heading">
        <span className="section-icon" style={{ background: '#2563eb' }}>
          👤
        </span>
        <h3>基础信息</h3>
      </div>

      <div className="avatar-row">
        <div className="avatar-preview">
          {value.avatar ? <img src={value.avatar} alt="头像预览" /> : <span>无头像</span>}
        </div>
        <div className="avatar-actions">
          <label className="btn btn-small btn-ghost avatar-upload">
            上传头像
            <input type="file" accept="image/*" onChange={handleAvatar} hidden />
          </label>
          {value.avatar && (
            <button className="btn btn-small btn-ghost" type="button" onClick={() => onChange('avatar', '')}>
              移除
            </button>
          )}
          <span className="avatar-hint">建议使用正方形图片，不超过 2MB</span>
        </div>
      </div>

      <div className="field-grid">
        {FIELDS.map((field) => (
          <div className="field" key={field.key}>
            <label>{field.label}</label>
            <input
              type="text"
              value={value[field.key] || ''}
              onChange={(event) => onChange(field.key, event.target.value)}
              placeholder={field.placeholder}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
