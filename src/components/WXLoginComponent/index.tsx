import React, { useEffect, useState, useRef } from 'react';
import { Modal, message } from 'antd';
import dayjs from 'dayjs';
import { useModel } from '@umijs/max';
import { getQRCode, wechatCheakScan } from '@/services/ant-design-pro/api';
import styles from './index.less';

let key = 0;
const modalWidth = {
  0: 700,
  1: 365,
};
const modalClosable = {
  0: false,
  1: true,
};
export default (props: any) => {
  const {
    wxLoginType,
    wxLoginVisible,
    getUserInfo,
    showLoginModal,
    setWxLoginVisible,
    setDoCloseWxLogin,
  } = useModel('loginModel');
  const [qrCodeData, setQrCodeData] = useState<{ key: string; url: string }>({
    key: '',
    url: '',
  });
  const [showFreshMask, setShowFreshMask] = useState<boolean>(false);
  const intervalRef = useRef<any>(null);
  const timeoutRef = useRef<any>(null);

  useEffect(() => {
    if (!wxLoginVisible) {
      setShowFreshMask(false);
      clearInterval(intervalRef.current);
      clearTimeout(timeoutRef.current);
    } else if (wxLoginVisible) {
      init();
    }
  }, [wxLoginVisible]);

  const init = () => {
    getQrCode();
    intervalRef.current = setInterval(async () => {
      if (key) {
        const res = await wechatCheakScan({ sceneId: key });
        if (res.error.errorCode == 0) {
          message.success('登录成功');
          getUserInfo();
          setWxLoginVisible(false);
          window.location.reload();
        }
      }
    }, 2000);
  };

  const getQrCode = async () => {
    const res = await getQRCode();
    key = res.data.key;
    setQrCodeData(res.data);
    timeoutRef.current = setTimeout(() => {
      wxLoginVisible ? setShowFreshMask(true) : null;
    }, 65000);
  };

  const goAccountLogin = () => {
    setWxLoginVisible(false);
    showLoginModal();
  };

  const goAgreement = () => {
    window.open('/agreement');
  };

  const freshQrcode = async () => {
    await getQrCode();
    setShowFreshMask(false);
  };

  const onClose = () => {
    setDoCloseWxLogin(true);
    setWxLoginVisible(false);
  };

  return (
    <Modal
      width={modalWidth[wxLoginType]}
      footer={null}
      visible={wxLoginVisible}
      maskClosable={false}
      centered={true}
      closable={modalClosable[wxLoginType]}
      destroyOnClose={true}
      wrapClassName={styles.loginModal}
      onCancel={onClose}
    >
      <div className={styles.loginContainer}>
        <div className={styles.cancelIcon} onClick={onClose}>
          <i className="iconfont icon-close" />
        </div>
        <div className={styles.leftContainer}>
          <img src={'/imgs/image_logo1.png'} className={styles.logo} />
          <div className={styles.title}>
            <div className={styles.text1}>专业AI建筑渲染工具</div>
            <div>为您创造AI智能渲染技术</div>
          </div>
        </div>
        <div className={styles.rightContainer}>
          <div className={styles.rightTitle}>
            <img src="/imgs/header-icon.png" />
          </div>
          <span className={styles.rightSubTitleText}>优秀的设计师都在用</span>
          <div className={styles.rightQrCode}>
            {showFreshMask ? (
              <div className={styles.qrCodeMask} onClick={freshQrcode}>
                <i className="iconfont icon-refresh" />
                <span>刷新</span>
              </div>
            ) : null}
            <img className="noNeedToHandleLoadedError" src={qrCodeData?.url} />
          </div>
          <div className={styles.qrCodeSubTitle}>
            <i className="iconfont icon-weixin" />
            <span>
              微信扫码，<span style={{ color: '#29AD0B' }}>关注</span>
              公众号即登录
            </span>
          </div>
          <div className={styles.bottomLine}>
            若继续，则表示您同意
            <span onClick={goAgreement} style={{ cursor: 'pointer' }}>
              《Evai用户协议》
            </span>
          </div>
        </div>
      </div>
    </Modal>
  );
};
