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
  Upload,
  message,
} from 'antd';
import COS from '@/components/Cos';
import Header from '@/components/Header';
import { arch_prompt } from '@/config/prompts';
import { useModel, history, useLocation } from '@umijs/max';
import { useInterval, useDebounceFn } from 'ahooks';
import { QuestionCircleOutlined, DownOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { startTask, getTaskByTaskId } from '@/services/ant-design-pro/api';
import Joyride from 'react-joyride';
import dayjs from 'dayjs';
import './index.scss';
import { ActionRightTickets, ActionRightTickets_Small } from '@/components/ActionRightTickets';

const { TextArea } = Input;
const { TabPane } = Tabs;
const { Dragger } = Upload;

const Draw = () => {
  const {
    allClassify,
    tickets,
    get_tickets,
    set_result_imgs,
    set_start_img,
    set_result_single_img,
    set_function_page,
  } = useModel('global');
  const { setShowRechargeModal, userInfo } = useModel('loginModel');
  const [show_start_tab, set_show_start_tab] = useState(false);
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState(1);
  const [promptTxt, setPromptTxt] = useState('阳光，深色调，黑色');
  const [active_type, set_active_type] = useState(0);

  const [upload_img, set_upload_img] = useState('');
  const [upload_show_img, set_upload_show_img] = useState('');
  const [task_id, set_task_id] = useState('');
  const [queue_num, set_queue_num] = useState(0);
  const [interval, setInterval] = useState(undefined);
  const [has_start, set_has_start] = useState(false);
  const [red, set_red] = useState(false);
  const [orange, set_orange] = useState(false);
  const [blue, set_blue] = useState(false);
  const [green, set_green] = useState(false);
  const [pink, set_pink] = useState(false);
  const [purple, set_purple] = useState(false);
  const [yellow, set_yellow] = useState(false);
  const [joyRun, setJoyRun] = useState(false);
  const { search } = useLocation();
  const searchParams = new URLSearchParams(search);
  const img = searchParams.get('img');

  useEffect(() => {
    get_tickets();
    if (!userInfo.userId) {
      message.info('请先登录');
      location.href = '/list';
      return;
    }

    if (img) {
      set_upload_img(img);
    }

    if (localStorage.getItem('joyRun_colorFlatPicture') != '1') {
      localStorage.setItem('joyRun_colorFlatPicture', '1');
      setJoyRun(true);
    }
  }, []);

  const clear = useInterval(async () => {
    const res = await getTaskByTaskId({ taskId: task_id });
    if (res.data?.resultImg && res.data?.status == 1 && res.error.errorCode == 0) {
      // 运行完成
      setInterval(undefined);
      const img_arr = res.data?.resultImg.split(';');
      set_start_img(`${upload_img}`);
      set_function_page(8);
      message.success('渲染完成');
      if (img_arr.length == 1) {
        set_result_single_img(img_arr[0]);
        history.push('/done2?id=' + task_id);
      } else {
        set_result_imgs(img_arr);
        history.push('/done2?id=' + task_id);
      }
      set_has_start(false);
      return;
    }
    if (res.data.status == 2) {
      message.error('流程失败，请联系客服');
      setInterval(undefined);
      return;
    }
    if (res.data && res.error.errorCode == 0) {
      set_queue_num(res.data.number);
      return;
    }
    console.log('res', res);
  }, interval);

  const onChange = (newValue) => {
    setInputValue(newValue);
  };

  const customRequest = (option, type) => {
    console.log(option);
    const key = `${new Date().getTime()}_${option.file.size}_.${option.file.name.split('.').pop()}`;
    COS.uploadFile(
      {
        Bucket: 'evai-user-update-1313581156' /* 填入您自己的存储桶，必须字段 */,
        Region: 'ap-nanjing' /* 存储桶所在地域，例如ap-beijing，必须字段 */,
        Key: key /* 存储在桶里的对象键（例如1.jpg，a/b/test.txt），必须字段 */,
        Body: option.file /* 必须，上传文件对象，可以是input[type="file"]标签选择本地文件后得到的file对象 */,
        // 支持自定义headers 非必须
      },
      (err, data) => {
        console.log(err || data.Location);
        if (!data.Location) {
          message.error('图片上传失败');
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

  const { run: start_task } = useDebounceFn(
    async () => {
      if (!userInfo.userId) {
        message.info('请先登录');
        return;
      }
      if (!tickets || tickets == 0) {
        message.info('今日次数已用完');
        setShowRechargeModal(true);
        return;
      }
      set_has_start(true);
      const res = await startTask({
        image: upload_img.includes('http') ? upload_img : `https://${upload_img}`,
        text: promptTxt,
        classifyId1: allClassify[12]?.id,
        classifyWord1: allClassify[12]?.name,
      });
      if (res.error.errorCode == 0 && res.data?.taskId != null) {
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
          message.error('任务发起失败，taskId为null');
        } else {
          message.error(res.error.errorMsg);
        }
      }
      console.log('res', res);
    },
    {
      wait: 500,
    },
  );

  const steps = [
    {
      target: '.ant-btn-primary',
      content: '',
    },
    {
      target: '.joy1',
      content: (
        <div>
          <div className="titleContainer">
            <img src="/imgs/icon_bq.png" />
            <div className="joyTitle">彩平图教学</div>
          </div>
          <div style={{ color: '#000', textAlign: 'left', marginLeft: 16 }}>
            这里填写一些色彩材质相关的提示词，可以作用到渲染结果上
          </div>
        </div>
      ),
    },
  ];

  return (
    <>
      <Header />
      <Joyride
        run={joyRun}
        continuous={true}
        steps={steps}
        disableScrolling={true}
        showSkipButton={true}
        locale={{ back: '上一步', close: '关闭', next: '下一步', skip: '跳过', last: '完成引导' }}
        styles={{
          options: {
            arrowColor: '#e3ffeb',
            primaryColor: '#005AFF',
          },
        }}
      />
      <div className="ColorFlatPicture">
        <div className="draw-right">
          <div className="right-content">
            <div
              className="draw-back"
              onClick={() => {
                location.href = '/list';
              }}
            >
              <ArrowLeftOutlined style={{ marginRight: 12, cursor: 'pointer' }} />
              <span>彩平图</span>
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
                        <div className="title">正在渲染中</div>
                        {Number(queue_num) <= 1 ? (
                          <div className="queue">正在执行你的任务，预计10秒完成</div>
                        ) : (
                          <div className="queue">{`（前方${
                            Number(queue_num) > 0 ? Number(queue_num) - 1 : 0
                          }人排队，预计${10 * Number(queue_num)}秒完成）`}</div>
                        )}
                        <div className="draw-tip">
                          每次渲染结果都是随机的哦，若渲染不满意，可多试几次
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
                      beforeUpload={(file) => {
                        const img_size = file.size / 1024 / 1024;
                        const isImg = file.type.includes('image');
                        console.log('file', file);
                        if (!isImg) {
                          message.error(`请上传图片`);
                          return false;
                        }
                        if (img_size > 10) {
                          message.info('图片大小不能超过10M哦');
                          return false;
                        }
                        return true;
                      }}
                      customRequest={(option) => customRequest(option, 2)}
                    >
                      <div className="pic-container-inner">
                        <img src={'/imgs/icon_tpsc.png'} className="icon-draw" />
                        <div className="label">拖动底图到此处或点击上传图片</div>
                        <div className="label">或者尝试以下模版图片</div>
                      </div>
                    </Dragger>
                    <div
                      style={{
                        display: 'flex',
                        gap: 24,
                      }}
                    >
                      <img
                        style={{ width: 160, borderRadius: 4, cursor: 'pointer' }}
                        onClick={(e) => {
                          console.log(123123);
                          set_upload_img(
                            'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%BB%BA%E7%AD%91%E8%AF%A6%E6%83%85%E9%A1%B5/su%E6%88%AA%E5%9B%BE.jpeg',
                          );
                        }}
                        src={
                          'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%BB%BA%E7%AD%91%E8%AF%A6%E6%83%85%E9%A1%B5/su%E6%88%AA%E5%9B%BE.jpeg'
                        }
                      />
                      <img
                        style={{ width: 160, borderRadius: 4, cursor: 'pointer' }}
                        onClick={(e) => {
                          console.log(123123);
                          set_upload_img(
                            'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%BB%BA%E7%AD%91%E8%AF%A6%E6%83%85%E9%A1%B5/su%E6%88%AA%E5%9B%BE.jpeg',
                          );
                        }}
                        src={
                          'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%BB%BA%E7%AD%91%E8%AF%A6%E6%83%85%E9%A1%B5/su%E6%88%AA%E5%9B%BE.jpeg'
                        }
                      />
                      <img
                        style={{ width: 160, borderRadius: 4, cursor: 'pointer' }}
                        onClick={(e) => {
                          console.log(123123);
                          set_upload_img(
                            'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%BB%BA%E7%AD%91%E8%AF%A6%E6%83%85%E9%A1%B5/su%E6%88%AA%E5%9B%BE.jpeg',
                          );
                        }}
                        src={
                          'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%BB%BA%E7%AD%91%E8%AF%A6%E6%83%85%E9%A1%B5/su%E6%88%AA%E5%9B%BE.jpeg'
                        }
                      />
                    </div>
                  </div>
                )}
                <div className="bottom-draw">
                  <div className="left-wrapper">
                    <div className="content joy1">
                      <TextArea
                        autoSize={{ minRows: 5, maxRows: 5 }}
                        value={promptTxt}
                        onChange={(e) => setPromptTxt(e.target.value)}
                        placeholder=""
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
                      beforeUpload={(file) => {
                        const img_size = file.size / 1024 / 1024;
                        const isImg = file.type.includes('image');
                        console.log('file', file);
                        if (!isImg) {
                          message.error(`请上传图片`);
                          return false;
                        }
                        if (img_size > 10) {
                          message.info('图片大小不能超过10M哦');
                          return false;
                        }
                        return true;
                      }}
                      customRequest={(option) => customRequest(option, 2)}
                    >
                      <div className="btn1">上传图片</div>
                    </Upload>
                    <div
                      className="btn2"
                      onClick={() => {
                        if (has_start) {
                          message.info('正在渲染中');
                          return;
                        }
                        if (upload_img) {
                          start_task(1);
                        } else {
                          message.info('请上传图片');
                        }
                      }}
                    >
                      开始渲染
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
                  <div className="title1">效果展示：</div>
                  <div className="title2">可填写任意颜色或者氛围，比如“莫兰迪色，绿色，时尚”</div>
                  <div className="content">
                    <div className="pic-item">
                      <img
                        src={
                          'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/%E5%88%97%E8%A1%A8%E9%A1%B5%E5%9B%BE/%E5%AE%A4%E5%86%85AI/%E5%BD%A9%E5%B9%B3%E5%9B%BE/1.png?imageMogr2/quality/90/format/jpg/interlace/1/thumbnail/512x'
                        }
                        className="picture"
                      />
                      <div className="name">原图效果</div>
                    </div>
                    <i className="iconfont icon-down-jiantou" />
                    <div className="pic-item">
                      <img
                        src={
                          'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/%E5%88%97%E8%A1%A8%E9%A1%B5%E5%9B%BE/%E5%AE%A4%E5%86%85AI/%E5%BD%A9%E5%B9%B3%E5%9B%BE/2.png?imageMogr2/quality/90/format/jpg/interlace/1/thumbnail/512x'
                        }
                        className="picture"
                      />
                      <div className="name">渲染后效果</div>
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
