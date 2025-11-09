import { useLocation } from '@umijs/max';
import styles from './index.scss';

const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear();
  const location_ref = useLocation();
  return location_ref.pathname == '/lama' ? null : (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#fff',
        background: '#171717',
        padding: 24,
      }}
      className={styles.footer}
      onClick={() => {
        window.open('https://beian.miit.gov.cn/');
      }}
    >
      <span
        style={{ cursor: 'pointer' }}
      >{`©copyright 2024-${currentYear} 南京伊维尔科技有限公司版权所有 苏ICP备2024092536号-1`}</span>
    </div>
  );
};

export default Footer;
