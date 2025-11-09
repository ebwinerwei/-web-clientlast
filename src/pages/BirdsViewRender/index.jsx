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
  Upload,
  message,
} from 'antd';
import Header from '@/components/Header';
import { ArrowLeftOutlined, QuestionCircleOutlined, DownOutlined } from '@ant-design/icons';
import COS from '@/components/Cos';
import { ActionRightTickets, ActionRightTickets_Small } from '@/components/ActionRightTickets';
import { arch_prompt } from '@/config/prompts';
import { useModel, history, useLocation } from '@umijs/max';
import { useInterval, useDebounceFn } from 'ahooks';
import { startTask, getTaskByTaskId } from '@/services/ant-design-pro/api';
import dayjs from 'dayjs';
import './index.scss';

const { TextArea } = Input;
const { TabPane } = Tabs;
const { Dragger } = Upload;

const atmosphere_list = [
  { label: '白天', value: 'day' },
  {
    label: '夜晚',
    value: '(in the night,lighting:1.2)',
  },
];

const Draw = () => {
  const {
    allClassify,
    tickets,
    get_tickets,
    set_result_imgs,
    start_img,
    set_start_img,
    result_single_img,
    set_result_single_img,
    set_function_page,
  } = useModel('global');
  const { search } = useLocation();
  const searchParams = new URLSearchParams(search);
  const img = searchParams.get('img');
  const { setShowRechargeModal, userInfo } = useModel('loginModel');
  const [show_start_tab, set_show_start_tab] = useState(false);
  const [open, setOpen] = useState(false);
  const [cnStrength, set_cnStrength] = useState(0.4);
  const [promptTxt, setPromptTxt] = useState('');
  const [style_img, set_style_img] = useState('');
  const [upload_img, set_upload_img] = useState('');
  const [upload_show_img, set_upload_show_img] = useState('');
  const [task_id, set_task_id] = useState('');
  const [queue_num, set_queue_num] = useState(0);
  const [interval, setInterval] = useState(undefined);
  const [has_start, set_has_start] = useState(false);

  const [classifyId2, set_classifyId2] = useState('');
  const [classifyId2_index, set_classifyId2_index] = useState(0);
  const [view, set_view] = useState('');
  const [ignoreWordAndImage, set_ignoreWordAndImage] = useState(false);
  const [atmosphere, set_atmosphere] = useState('day');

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
  }, []);

  useEffect(() => {
    set_classifyId2(allClassify[2]?.children?.[0]?.id);
  }, [allClassify]);

  const clear = useInterval(async () => {
    const res = await getTaskByTaskId({ taskId: task_id });
    if (res.data?.resultImg && res.data?.status == 1 && res.error.errorCode == 0) {
      // 运行完成
      const img_arr = res.data?.resultImg.split(';');
      set_start_img(`${upload_img}`);
      set_function_page(2);
      message.success('渲染完成');
      if (img_arr.length == 1) {
        set_result_single_img(img_arr[0]);
        history.push('/done2?id=' + task_id);
      } else {
        set_result_imgs(img_arr);
        history.push('/done2?id=' + task_id);
      }
      setInterval(undefined);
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
    set_cnStrength(newValue);
  };

  const promptContent = (
    <div className="popContainer">
      提示词（点击自动写入输入框）
      <Tabs defaultActiveKey="1" tabPosition={'top'} style={{ height: 220 }}>
        {arch_prompt.map((v, i) => {
          const id = String(i);
          return (
            <TabPane tab={`${v.category.zh}`} key={id}>
              <div className={'subPrompt'}>
                {v.subcategories.map((t) => {
                  return (
                    <Tag
                      key={t.en}
                      color="success"
                      style={{
                        fontSize: 18,
                        marginBottom: 8,
                        padding: '2px 12px',
                        cursor: 'pointer',
                      }}
                      onClick={() => {
                        if (promptTxt) {
                          const txt = promptTxt + `,${t.en}`;
                          setPromptTxt(txt);
                        } else {
                          setPromptTxt(`${t.en}`);
                        }
                      }}
                    >{`${t.en}`}</Tag>
                  );
                })}
              </div>
            </TabPane>
          );
        })}
      </Tabs>
    </div>
  );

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
          set_classifyId2(-1);
        } else if (type == 2) {
          set_upload_img(`${data?.Location}`);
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
    async (num) => {
      if (!tickets || tickets == 0) {
        message.info('今日次数已用完');
        setShowRechargeModal(true);
        return;
      }
      if (has_start) {
        message.info('正在渲染中');
        return;
      }
      if (!upload_img) {
        message.info('请上传图片');
        return;
      }
      if (!userInfo.userId) {
        message.info('请先登录');
        return;
      }
      set_has_start(true);
      const params = {
        num,
        text: atmosphere,
        image: upload_img.includes('http') ? upload_img : `https://${upload_img}`,
        classifyId1: allClassify[2]?.id,
        classifyWord1: allClassify[2]?.name,
        cnStrength,
        ignoreWordAndImage: ignoreWordAndImage,
      };
      if (classifyId2 == -1 && style_img) {
        params.ipadapterImgage = `https://${style_img}`;
      } else {
        params.classifyId2 = classifyId2;
        params.classifyWord2 = allClassify[2]?.children[classifyId2_index]?.name;
      }
      const res = await startTask(params);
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

  console.log('tickets', allClassify);
  return (
    <>
      <Header />
      <div className="birdsViewRender">
        <div className="draw-left">
          <div
            className="draw-back"
            onClick={() => {
              location.href = '/list';
            }}
          >
            <ArrowLeftOutlined style={{ marginRight: 12, cursor: 'pointer' }} />
            <span>鸟瞰场景渲染</span>
          </div>
          <div className="style">
            <div className="title">出图风格：</div>
            <div className="style-content">
              {/* <div className="style-item">
                {!style_img ? (
                  <Upload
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
                    customRequest={(option) => customRequest(option, 1)}
                  >
                    <div className="item-wrapper">
                      <div className="plus">+</div>
                      <div className="plus-label">上传风格参考图</div>
                    </div>
                  </Upload>
                ) : (
                  <div className="style-item" onClick={() => set_classifyId2(-1)}>
                    <div className="item-wrapper">
                      <img src={`//${style_img}`} className="picture" />
                      {classifyId2 == -1 ? (
                        <div className="item-wrapper-active">
                          <i className="iconfont icon-tick" />
                        </div>
                      ) : null}
                      <div className="del" onClick={() => set_style_img('')}>
                        <img src={'/imgs/del.png'} className="del-icon" />
                      </div>
                    </div>
                    <div className="label">我的参考图</div>
                  </div>
                )}
              </div> */}
              {allClassify[2]?.children?.map((v, i) => {
                return (
                  <div
                    key={i}
                    className="style-item"
                    onClick={() => {
                      set_classifyId2(v.id);
                    }}
                  >
                    <div className="item-wrapper">
                      <img src={v.cover} className="picture" />
                      {classifyId2 == v.id ? (
                        <div className="item-wrapper-active">
                          <i className="iconfont icon-tick" />
                        </div>
                      ) : null}
                    </div>
                    <div className="label">{v.name}</div>
                  </div>
                );
              })}
            </div>
            <div className="angle">
              <div className="space-title">氛围：</div>
              <div className="select">
                <Select
                  value={atmosphere}
                  onChange={(e) => set_atmosphere(e)}
                  placeholder="请选择氛围"
                >
                  {atmosphere_list.map((v) => {
                    return (
                      <Select.Option key={v.label} value={v.value}>
                        {v.label}
                      </Select.Option>
                    );
                  })}
                </Select>
              </div>
            </div>
          </div>
        </div>
        <div className="draw-right">
          <div className="right-content">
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
                  <Tooltip title="和底图结构的相似程度，越高越相似。默认0.5">
                    <img src={'/imgs/wenhao.png'} className="icon" />
                  </Tooltip>
                  <div className="label">与底图的相似度：</div>
                  <div className="slide">
                    <Slider min={0.1} step={0.05} max={1} onChange={onChange} value={cnStrength} />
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
                    onMouseLeave={() => set_show_start_tab(false)}
                    onMouseEnter={() => {
                      set_show_start_tab(true);
                    }}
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
                    开始渲染 <DownOutlined className="btn2_icon" />
                    {show_start_tab ? (
                      <div className="continue_down">
                        <div onClick={() => start_task(1)}>生成1张</div>
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            if (userInfo?.type != 1 && userInfo?.type != 2) {
                              setShowRechargeModal(true);
                              return;
                            }
                            start_task(2);
                          }}
                        >
                          生成2张
                          <img src="/imgs/iconvip.png" />
                        </div>
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            if (userInfo?.type != 1 && userInfo?.type != 2) {
                              setShowRechargeModal(true);
                              return;
                            }
                            start_task(3);
                          }}
                        >
                          生成3张
                          <img src="/imgs/iconvip.png" />
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
            <div className="right">
              <ActionRightTickets />
              <div className="bottom">
                <div className="title">可渲染底图类型：</div>
                <div className="content">
                  <div className="pic-item">
                    <img
                      src={
                        'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%A4%A7%E9%B8%9F%E7%9E%B0%E8%AF%A6%E6%83%85%E9%A1%B5/%E5%BD%A9%E7%BB%98.jpg'
                      }
                      className="picture"
                    />
                    <div className="name">彩绘</div>
                  </div>
                  <div className="pic-item">
                    <img
                      src={
                        'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%A4%A7%E9%B8%9F%E7%9E%B0%E8%AF%A6%E6%83%85%E9%A1%B5/%E6%89%8B%E7%BB%98%E7%BA%BF%E7%A8%BF.jpg'
                      }
                      className="picture"
                    />
                    <div className="name">手绘线稿</div>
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
