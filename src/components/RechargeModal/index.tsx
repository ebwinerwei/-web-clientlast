import { useEffect, useState } from 'react';
import { Modal, message, Divider, Button, Table } from 'antd';
import { useModel, history } from '@umijs/max';
import { useInterval } from 'ahooks';
import { QRCodeSVG } from 'qrcode.react';
import dayjs from 'dayjs';
import {
  createOrder,
  createAliPayOrder,
  completeOrder,
  checkOrder,
} from '@/services/ant-design-pro/api';
import './index.scss';

const table_data = [
  {
    key: '1',
    duibi: '每日AI渲染次数',
    feihuiyuan: '10次',
    putong: '100次',
    yongjiu: '畅爽不限次',
  },
  {
    key: '2',
    duibi: '每日GPT次数',
    feihuiyuan: '5次',
    putong: '30次',
    yongjiu: '100次',
  },
  {
    key: '3',
    duibi: '实时渲染次数',
    feihuiyuan: '10次',
    putong: '50次',
    yongjiu: '畅爽不限次',
  },
  {
    key: '4',
    duibi: '渲染速度',
    feihuiyuan: '无法提速',
    putong: '提速40%',
    yongjiu: '提速80%',
  },
  {
    key: '5',
    duibi: '清晰度提升',
    feihuiyuan: '不可用',
    putong: '可用',
    yongjiu: '可用',
  },
  {
    key: '6',
    duibi: '同时渲染张数',
    feihuiyuan: '1张',
    putong: '3张',
    yongjiu: '3张',
  },
];

const discount_list = [
  { price: 59, real_price: 89 },
  { price: 299, real_price: 534 },
  { price: 399, real_price: 1068 },
  { price: 999, real_price: 1999 },
];
const Index: React.FC = (props: any) => {
  const {
    userInfo,
    showRechargeModal,
    setShowRechargeModal,
    setShowClientDownloadModal,
    setWxLoginVisible,
  } = useModel('loginModel');
  const [discount, setDiscount] = useState(4);
  const [payType, setPayType] = useState(0);
  const [orderNo, set_orderNo] = useState('');
  const [interval, setInterval] = useState<number | undefined>(undefined);
  const [wx_path, set_wx_path] = useState('weixin://wxpay/bizpayurl?pr=7eHfbmCz3');

  const clear = useInterval(async () => {
    const res = await checkOrder({ orderNo });
    if (res.data.status == 1) {
      setInterval(undefined);
      Modal.success({
        title: '提醒',
        content: '支付成功，3秒后将刷新页面',
      });
      setTimeout(() => {
        window.location.reload();
      }, 3000);
    }
    console.log('res', res);
  }, interval);

  useEffect(() => {
    if (!showRechargeModal) {
      setInterval(undefined);
    } else {
      if (!userInfo.userId) {
        message.info('请先登录');
        setShowRechargeModal(false);
        setWxLoginVisible(true);
        return;
      }
    }
    return () => {
      setInterval(undefined);
    };
  }, [showRechargeModal]);

  useEffect(() => {
    const fun = async () => {
      if (!showRechargeModal) {
        return;
      }
      if (!userInfo.userId) {
        return;
      }
      let res = null;
      if (payType == 0) {
        res = await createOrder({ id: discount });
        console.log('resresresresres', res);
        if (res.error.errorCode == 0) {
          set_orderNo(res.data.orderNo);
          set_wx_path(res.data.qrcode);
        } else {
          message.error(res.error.errorMsg);
        }
      } else {
        res = await createAliPayOrder({ id: discount });
        console.log('resresresresres', res);
        if (res.error.errorCode == 0) {
          set_orderNo(res.data.orderNo);
          set_wx_path(res.data.qrcode);
          let o = document.getElementById('alipayFrame');
          let ed = document.all ? o.contentWindow.document : o.contentDocument;
          ed.open();
          ed.write(res.data.qrcode); // 放入支付宝的表单数据
          ed.close();
          ed.contentEditable = true;
          ed.designMode = 'on';
        } else {
          message.error(res.error.errorMsg);
        }
      }
      setInterval(3000);
    };
    fun();
  }, [payType, discount, showRechargeModal]);

  const do_completeOrder = async () => {
    const res = await completeOrder({ orderNo });
    if (res.data.status == 1) {
      Modal.success({
        title: '提醒',
        content: '支付成功，3秒后将刷新页面',
      });
      setTimeout(() => {
        window.location.reload();
      }, 3000);
    } else {
      message.info('订单尚未支付');
    }
    console.log('resresresresres', res);
  };

  const columns = [
    {
      title: '权益类型对比',
      dataIndex: 'duibi',
      key: 'duibi',
      render: (text: any) => <span style={{ color: '#999' }}>{text}</span>,
    },
    {
      title: '非会员',
      dataIndex: 'feihuiyuan',
      key: 'feihuiyuan',
      render: (text: any) => <span style={{ color: '#999' }}>{text}</span>,
    },
    {
      title: '普通会员',
      dataIndex: 'putong',
      key: 'putong',
      render: (text: any) => <span style={{ color: '#999' }}>{text}</span>,
    },
    {
      title: '永久会员',
      dataIndex: 'yongjiu',
      key: 'yongjiu',
      render: (text: any) => <span style={{ color: '#999' }}>{text}</span>,
    },
  ];

  return (
    <Modal
      width={1142}
      footer={null}
      visible={showRechargeModal}
      maskClosable={false}
      centered={true}
      closable={false}
      destroyOnClose={true}
      className="vip-recharge-modal-wrap"
      onCancel={() => setShowRechargeModal(false)}
    >
      <div className="vip-recharge-modal">
        <div className="vip-top">
          <div className="vip-left">
            {userInfo?.type == 1 || userInfo?.type == 2 ? (
              <img src={'/imgs/iconvip.png'} className="avatar" />
            ) : null}
            {userInfo?.userId ? <img src={userInfo?.avatar} className="user_avatar"></img> : null}
            <div className="name">
              <div>{userInfo?.nickname}</div>
              {userInfo?.userId ? (
                <div className="time">
                  {`到期时间：${dayjs(userInfo.endTime).format('YYYY-MM-DD')}`}
                </div>
              ) : null}
            </div>
          </div>
          <div className="close" onClick={() => setShowRechargeModal(false)}>
            <i className="iconfont icon-close" style={{ color: '#fff', fontSize: 24 }} />
          </div>
        </div>
        <div className="vip-content">
          <div className="left">
            <div className="top">
              <div
                className={`item ${discount === 1 && 'active'}`}
                onClick={() => {
                  setPayType(0);
                  setDiscount(1);
                }}
              >
                <div className="discount">7.9折</div>
                <div className="month">1个月</div>
                <div className="money">￥59</div>
                <div className="old">原价：¥89</div>
                <div className="day">低至1.9元/天</div>
              </div>
              <div className={`item ${discount === 2 && 'active'}`} onClick={() => setDiscount(2)}>
                <div className="discount">5.5折</div>
                <div className="month">6个月</div>
                <div className="money">￥299</div>
                <div className="old">原价：¥534</div>
                <div className="day">低至1.6元/天</div>
              </div>
              <div className={`item ${discount === 3 && 'active'}`} onClick={() => setDiscount(3)}>
                <div className="discount">3.7折</div>
                <div className="month">12个月</div>
                <div className="money">￥399</div>
                <div className="old">原价：¥1068</div>
                <div className="day">低至1.1元/天</div>
              </div>
              <div
                className={`item last ${discount === 4 && 'active'}`}
                onClick={() => setDiscount(4)}
              >
                <div className="discount">只涨不跌</div>
                <div className="month">永久权益</div>
                <div className="money">￥999</div>
                <div className="old">原价：¥1999</div>
                <div className="day">永久会员，超值抢购</div>
              </div>
            </div>
            <div
              className="tip"
              onClick={() => {
                setShowClientDownloadModal(true);
                setShowRechargeModal(false);
              }}
            >{`不想花钱？下载客户端即可永久免费 >`}</div>
            <Divider style={{ margin: '10px 0' }} />
            <div className="title">会员权益说明</div>
            <div className="quanyi-content">
              <Table
                style={{ width: '100%' }}
                size="small"
                columns={columns}
                dataSource={table_data}
                pagination={false}
              />
            </div>
          </div>
          <div className="right">
            <div className="pay">
              实付 ￥<span>{discount_list[discount - 1]?.price}</span>
            </div>
            <div className="pay-count">
              已优惠{discount_list[discount - 1]?.real_price - discount_list[discount - 1]?.price}元
            </div>
            <div className="pay-type">
              <div
                className={payType == 0 ? 'wechat active_pay' : 'wechat'}
                onClick={() => setPayType(0)}
              >
                {payType == 0 ? <i className="iconfont icon-xuanzejiaobiao" /> : null}
                <img src={'/imgs/icon_wx.png'} className="weixin" />
                微信支付
              </div>
              <div
                className={payType == 1 ? 'zhifubao active_pay' : 'zhifubao'}
                onClick={() => setPayType(1)}
              >
                {payType == 1 ? <i className="iconfont icon-xuanzejiaobiao" /> : null}
                <img src={'/imgs/icon_zfb.png'} className="zhi" />
                支付宝
              </div>
            </div>
            <div className="qrcode">
              {payType == 0 ? (
                <QRCodeSVG size={200} value={wx_path} />
              ) : (
                <iframe id="alipayFrame" frameBorder="no" width="220" height="220" />
              )}
              <div
                className="label"
                onClick={() => {
                  window.open('/agreement');
                }}
              >
                支付则默认同意
                <span style={{ color: 'blue', cursor: 'pointer', marginTop: 12 }}>
                  《Evai用户协议》
                </span>
              </div>
              <Button type="default" onClick={do_completeOrder} style={{ marginTop: 12 }}>
                支付成功，点击刷新
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default Index;
