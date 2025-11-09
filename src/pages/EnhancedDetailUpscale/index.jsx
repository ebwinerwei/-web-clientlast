import { useState, useEffect } from 'react';
import {
  Select,
  Slider,
  InputNumber,
  Popover,
  Tabs,
  Tag,
  Input,
  Tooltip,
  Checkbox,
  Row,
  Col,
  Upload,
  message,
} from 'antd';
import Header from '@/components/Header';
import COS from '@/components/Cos';
import { arch_prompt } from '@/config/prompts';
import { useModel, history, useLocation } from '@umijs/max';
import { useInterval, useDebounceFn } from 'ahooks';
import { QuestionCircleOutlined, DownOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { startTask, getTaskByTaskId } from '@/services/ant-design-pro/api';
import dayjs from 'dayjs';
import './index.scss';
import { ActionRightTickets, ActionRightTickets_Small } from '@/components/ActionRightTickets';
import { t } from '@/utils/lang';
import { preprocessImageFile } from '@/utils/imagePreProcessor';

const { TextArea } = Input;
const { TabPane } = Tabs;
const { Dragger } = Upload;

const Draw = () => {
  const {
    allClassify,
    tickets,
    start_img,
    result_single_img,
    get_tickets,
    set_result_imgs,
    set_start_img,
    set_result_single_img,
    set_function_page,
    check_history_data,
  } = useModel('global');
  const { search } = useLocation();
  const searchParams = new URLSearchParams(search);
  const img = searchParams.get('img');
  const { setShowRechargeModal, userInfo } = useModel('loginModel');
  const [show_start_tab, set_show_start_tab] = useState(false);
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState(1);
  const [promptTxt, setPromptTxt] = useState('');
  const [active_type, set_active_type] = useState(0);
  
  const [lock, set_lock] = useState(2); //画像拡大倍率の設定

  const [upload_img, set_upload_img] = useState('');
  const [upload_show_img, set_upload_show_img] = useState('');
  const [task_id, set_task_id] = useState('');
  const [queue_num, set_queue_num] = useState(0);
  const [interval, setInterval] = useState(undefined);
  const [has_start, set_has_start] = useState(false);
  const [number, setNumber] = useState(60);
    // 显示时长：不放大/放大各档
  useEffect(() => {
    setNumber(getBaseSeconds(lock));
  }, [lock]);

  // 基准时长：由 lock 映射
  const getBaseSeconds = (lockVal) => {
    const n = Math.round((Number(lockVal) || 0) * 2) / 2; // 规整到 0.5 步进
    if (n === 2)   return 60; // 放大
    if (n === 2.5) return 70; // 放大
    if (n === 3)   return 80; // 放大
    return 50;                 // 兜底
  };

  const [num_interval, set_num_interval] = useState(undefined);

  useEffect(() => {
    get_tickets();
    if (!userInfo?.userId) {
      message.info(t('请先登录'));
      location.href = '/list';
      return;
    }

    if (img) {
      const imgNode = new Image();
      imgNode.src = img;
      imgNode.onload = () => {
        // console.log('图片尺寸:', imgNode.width, 'x', imgNode.height);
        // if (imgNode.width > 1500 || imgNode.height > 1500) {
        //   message.info('图片尺寸不得大于1500，请先进行无损压缩');
        //   return;
        // }
        set_upload_img(img);
      };
    }
  }, []);

    useEffect(() => {
        //console.log('check_history_data', check_history_data);
        if (img) {
        set_upload_img(img);
        return;
        }
        if (check_history_data?.promptId) {
        set_upload_img(check_history_data.image);
        set_lock(check_history_data.lock ?? 2);
        }
    }, [allClassify, check_history_data, img]);

  const clear = useInterval(async () => {
    const res = await getTaskByTaskId({ taskId: task_id });
    if (res.data?.resultImg && res.data?.status == 1 && res.error.errorCode == 0) {
      // 运行完成
      const img_arr = res.data?.resultImg.split(';');
      set_start_img(`${upload_img}`);
      set_function_page(9);
      // message.success(t('渲染完成'));
      if (img_arr.length == 1) {
        set_result_single_img(img_arr[0]);
        history.push('/done2?id=' + task_id);
      } else {
        set_result_imgs(img_arr);
        history.push('/done2?id=' + task_id);
      }
      setNumber((res.data.queueNum + 1) * getBaseSeconds(lock));
      set_num_interval(undefined);
      setInterval(undefined);
      set_has_start(false);
      return;
    }
    if (res.data.status == 2) {
      message.error('流程失败，请联系客服');
      setInterval(undefined);
      setNumber((res.data.queueNum + 1) * getBaseSeconds(lock));
      set_num_interval(undefined);
      return;
    }
    // if (res.data && res.error.errorCode == 0) {
    //   set_queue_num(res.data.number);
    //   return;
    // }
    //console.log('res', res);
  }, interval);

  const clear2 = useInterval(async () => {
    if (number > 0) {
      setNumber(number - 1);
    }
  }, num_interval);

  const onChange = (newValue) => {
    setInputValue(newValue);
  };

  const customRequest = (option, type) => {
    //console.log(option);
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target.result;
      img.onload = () => {
        // console.log('图片尺寸:', img.width, 'x', img.height);
        // if (img.width > 1500 || img.height > 1500) {
        //   message.info('图片尺寸不得大于1500，请先进行无损压缩');
        //   return;
        // }
        const key = `${new Date().getTime()}_${option.file.size}_.${option.file.name
          .split('.')
          .pop()}`;
        message.loading({
          type: 'loading',
          content: t('图片上传中...'),
          duration: 0,
        });
        COS.uploadFile(
          {
            Bucket: 'blue-user-1304000175' /* 填入您自己的存储桶，必须字段 */,
            Region: 'ap-tokyo' /* 存储桶所在地域，例如ap-beijing，必须字段 */,
            Key: key /* 存储在桶里的对象键（例如1.jpg，a/b/test.txt），必须字段 */,
            Body: option.file /* 必须，上传文件对象，可以是input[type="file"]标签选择本地文件后得到的file对象 */,
            // 支持自定义headers 非必须
          },
          (err, data) => {
            //console.log(err || data.Location);
            message.destroy();
            if (!data.Location) {
              message.error(t('图片上传失败'));
              return;
            }
            if (type == 1) {
              set_style_img(data?.Location);
            } else if (type == 2) {
              set_upload_img(data?.Location);
              const reader = new FileReader();
              reader.onload = function (event) {
                set_upload_show_img(event.target.result);
              };
              // 读取文件内容并将其转换为数据 URL
              reader.readAsDataURL(option.file);
            }
          },
        );
      };
    };
    reader.readAsDataURL(option.file);
  };

  const { run: start_task } = useDebounceFn(
    async () => {
      if (!userInfo?.userId) {
        message.info(t('请先登录'));
        return;
      }
      if (!(userInfo.type == 1 || userInfo.type == 2)) {
        message.info(t('清晰度提升仅会员使用'));
        setShowRechargeModal(true);
        return;
      }
      if (!tickets || tickets == 0) {
        message.info(t('今日次数已用完'));
        setShowRechargeModal(true);
        return;
      }
      if (!tickets || tickets <= 3) {
        message.info(t('有償ユーザーのみ使用できます'));
        setShowRechargeModal(true);
        return;
      }
      if (!upload_img) {
        message.info(
        t('请上传图片') +
        '。　もしくは生成する画像のサイズを設定してください'
      );
        return;
      }

      set_has_start(true);
      message.loading({
        type: 'loading',
        content: t('开始设置，请稍等...'),
        duration: 0,
      });

      const res = await startTask({
        image: upload_img.includes('http') ? upload_img : `https://${upload_img}`,
        lock,lock,
        classifyId1: allClassify[28]?.id,
        classifyWord1: allClassify[28]?.name,
      });

      message.destroy();
      if (res.error.errorCode == 0 && res.data?.taskId != null) {
        setNumber((res.data.queueNum + 1) * getBaseSeconds(lock));
        set_num_interval(1000);
        set_queue_num(res.data.queueNum);
        set_task_id(res.data.taskId);
        get_tickets();
        setInterval(3000);
      } else {
        set_has_start(false);
        if (res.error.errorCode == 1) {
          message.error(res.error.errorMsg);
          return;
        }
        if (res.data?.taskId == null) {
          if (res.error.errorMsg == '未登录') {
            message.error(t('账号已在其他地方登录'));
            const res = await logout();
            setTimeout(() => {
              window.location.reload();
            }, 2000);
          } else {
            message.error(t('任务发起失败，taskId为null'));
          }
        } else {
          message.error(res.error.errorMsg);
        }
      }
      //console.log('res', res);
    },
    {
      wait: 500,
    },
  );

  return (
    <>
      <Header />
      <div className="enhanceddetailupscale">
        <div className="draw-right">
          <div className="right-content">
            <div
              className="draw-back"
              onClick={() => {
                if (window.history.length == 1) {
                  location.href = '/list';
                } else {
                  history.back();
                }
              }}
            >
              <ArrowLeftOutlined style={{ marginRight: 12, cursor: 'pointer' }} />
              <span>{t('高画質・解像度生成')}</span>
            </div>
            <div style={{ display: 'flex', height: '96%' }}>
              <div className="left">
                {upload_show_img || upload_img ? (
                  <div className="pic-container">
                    <img
                      src={
                        upload_show_img
                          ? upload_show_img
                          : upload_img.includes('http')
                          ? upload_img
                          : `https://${upload_img}`
                      }
                      className="upload-draw"
                    />
                    <img
                      src="/imgs/icon_sc.png"
                      className="del_icon"
                      onClick={() => {
                        set_upload_img('');
                        set_upload_show_img('');
                      }}
                    />
                    {has_start ? (
                    <div className="cover">
                      <img src={'/imgs/icon_zzxrz.png'} className="cover-icon" />
                      <div className="title">{t('正在渲染中')}</div>
                      {Number(number) === 0 ? (
                          // ★ 超时：用与「タスクを実行中」相同的白字样式
                          <div className="queue">{t('画像が急いで向かっています。少々お待ちください。')}</div>
                        ) : Number(queue_num) <= 1 ? (
                          <div className="queue">{`タスクを実行中、約${number}秒で完了予定`}</div>
                        ) : (
                          <div className="queue">{`（${t('前方')}${
                            Number(queue_num) > 0 ? Number(queue_num) - 1 : 0
                          }${t('人排队，预计')}${number}${t('秒完成')}）`}</div>
                        )}
                      <div className="draw-tip">
                        {t('每次渲染结果都是随机的哦')}
                      </div>
                      <div className="draw-tip">
                        {t('若渲染不满意，可多试几次')}
                      </div>
                    </div>
                  ) : null}
                  </div>
                ) : (
                  <div className="pic-container">
                    <Dragger
                      name="image"
                      multiple={false}
                      maxCount={1}
                      showUploadList={false}
                      beforeUpload={(file) => preprocessImageFile(file, t, message, false)}
                      customRequest={(option) => customRequest(option, 2)}
                    >
                      <div className="pic-container-inner">
                        <img src={'/imgs/icon_tpsc.png'} className="icon-draw" />
                        <div className="label">{t('拖拽底图到这里，或者点击上传')}</div>
                      </div>
                    </Dragger>
                  </div>
                )}
                <div className="bottom-draw">
                  <div className="left-wrapper">
                    <Tooltip
                        title={t(
                            '生成する画像の解像度をアップする機能です。ベース画像解像度の倍数を設定する。通常はデフォルト値で良いです。',
                        )}
                        >
                        <img src={'/imgs/wenhao.png'} className="icon" style={{ marginLeft: 20 }} />
                        </Tooltip>
                        <div className="label">{t('生成画像解像度設定：')}</div>
                        <div className="select">
                        <Select
                            defaultValue={2}
                            style={{
                            width: 120,
                            }}
                            value={lock}
                            onChange={(e) => set_lock(e)}
                            options={[
                            {
                                value: 2,
                                label: t('普通(2倍)'),
                            },
                            {
                                value: 2.5,
                                label: t('中(2.5倍)'),
                            },
                            {
                                value: 3,
                                label: t('高(3倍)'),
                            },
                            ]}
                        />
                        </div>
                  </div>
                  <div className="right-wrapper">
                    <ActionRightTickets_Small />
                    <Upload
                      name="image"
                      multiple={false}
                      maxCount={1}
                      disabled={has_start}
                      showUploadList={false}
                      beforeUpload={(file) => preprocessImageFile(file, t, message, false)}
                      customRequest={(option) => customRequest(option, 2)}
                    >
                      <div className="btn1">{t('上传图片')}</div>
                    </Upload>
                    <div
                      className={`btn2 ${has_start ? 'active_btn2' : ''}`}
                      onClick={() => {
                        if (has_start) {
                          message.info(t('正在渲染中'));
                          return;
                        }
                        if (upload_img) {
                          start_task(1);
                        } else {
                          message.info(t('请上传图片'));
                        }
                      }}
                    >
                      <img src={'/imgs/iconvip.png'} className="vip-icon" />
                      {t('开始渲染')}
                      {/* <DownOutlined className="btn2_icon" />
                      {show_start_tab ? (
                        <div className="continue_down">
                          <div onClick={() => start_task(1)}>生成1张</div>
                          <div onClick={() => start_task(2)}>
                            生成2张
                            <img src="/imgs/iconvip.png" />
                          </div>
                          <div onClick={() => start_task(3)}>
                            生成3张
                            <img src="/imgs/iconvip.png" />
                          </div>
                        </div>
                      ) : null} */}
                    </div>
                  </div>
                </div>
              </div>
              <div className="right">
                <ActionRightTickets />
                <div className="bottom">
                  <div className="title1">{t('效果展示：')}</div>
                  <div className="title2">
                    {t('不仅提升清晰度，更能提升图片细节和质感（光纤、阴影等）')}
                  </div>
                  <div className="content">
                    <div className="pic-item">
                      <img
                        src={
                          'https://blue-1304000175.cos.ap-tokyo.myqcloud.com/Eva%e7%9b%b8%e5%85%b3%2feva_imgs%2fweb%2fai%e8%af%a6%e6%83%85%e9%a1%b5%e5%8f%b3%e4%be%a7%2f%e9%80%9a%e7%94%a8AI%2fdetailzoompro%2faiDetailZoomProback.png'
                        }
                        className="picture"
                      />
                      <div className="name">{t('原图效果')}</div>
                    </div>
                    <i className="iconfont icon-down-jiantou" />
                    <div className="pic-item">
                      <img
                        src={
                          'https://blue-1304000175.cos.ap-tokyo.myqcloud.com/Eva%e7%9b%b8%e5%85%b3%2feva_imgs%2fweb%2fai%e8%af%a6%e6%83%85%e9%a1%b5%e5%8f%b3%e4%be%a7%2f%e9%80%9a%e7%94%a8AI%2fdetailzoompro%2faiDetailZoomProfront.png'
                        }
                        className="picture"
                      />
                      <div className="name">{t('渲染后效果')}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Draw;
