import React, { useEffect, useState, useRef } from "react";
import { manageLogin, getAccountList, deleteAccountList, createAccount, updateAccount } from '@/services/ant-design-pro/api';
// import { message, Input, Select, Button, Table, Popconfirm } from 'antd'
import { message, Input, Select, Button, Table, Popconfirm, Modal, InputNumber } from 'antd'
import { getFeatureOptions, getFeatureRemain, grantFeatureQuota, setFeatureQuota , getAccountDetail} from '@/services/ant-design-pro/api';

import dayjs from 'dayjs';
import LoginModal from './jsx/loginModal'
import AddUpdateModal from './jsx/addUpdateModal'
import './index.scss'

function View() {
  const [loginModalVisible, setLoginVisibleModal] = useState(false)
  const [addUpdateModalVisible, setAddUpdateModalVisible] = useState(false)
  const columns = useRef([
    {
      title: '账户id',
      dataIndex: 'accountId',
      key: 'accountId',
    },
    {
      title: '账户名称',
      dataIndex: 'accountNo',
      key: 'accountNo',
    },
    {
      title: '账户密码',
      dataIndex: 'password',
      key: 'password',
    },
    {
      title: '公司名称',
      key: 'remark',
      dataIndex: 'remark',
    },
    {
      title: '创建日期',
      key: 'createTime',
      dataIndex: 'createTime',
      render: (val) => {
        return val ? dayjs(val).format('YYYY-MM-DD') : ''
      }
    },
    {
      title: '账户有效期',
      key: 'vipValidTime',
      dataIndex: 'vipValidTime',
      render: (val) => {
        return val ? dayjs(val).format('YYYY-MM-DD') : ''
      }
    },
    {
      title: '账户类型',
      key: 'channelNo',
      dataIndex: 'channelNo',
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <>
          <Button type="link" onClick={() => {
            setAddUpdateModalVisible(true)
            setUpdateInfo(record)}
          }>修改</Button>
          <Popconfirm
            title="删除"
            description="确认删除该账户吗？"
            onConfirm={() => {
              confirmDelete(record)
            }}
            okText="确认"
            cancelText="取消"
          >
            <Button danger type="link">删除</Button>
          </Popconfirm>
          {/* ✅ 新增：计次管理 */}
          <Button type="link" onClick={() => openQuotaModal(record)}>
            计次管理
          </Button>
        </>
      ),
    },
  ])
  const [searchInfo, setSearchInfo] = useState({
    accountNo: '',
    remark: '',
    channelNo: '',
    pageNo: 1,
    pageSize: 10,
    loading: false
  })
  const [data, setData] = useState([])
  const [total, setTotal] = useState(0)
  const [updateInfo, setUpdateInfo] = useState({})

  // ===== 计次管理 Modal 的状态 Start=====
  const [quotaModalVisible, setQuotaModalVisible] = useState(false)
  const [quotaUser, setQuotaUser] = useState(null)             // 当前操作的用户（行记录）
  const [featureOptions, setFeatureOptions] = useState([])     // 功能下拉
  const [selectedFeature, setSelectedFeature] = useState(null) // 选中的功能ID（classifyId）
  const [quotaAmount, setQuotaAmount] = useState(1)            // 数量输入
  const [featureRemain, setFeatureRemain] = useState(undefined)     // 当前剩余（查询前不显示）
  const [quotaLoading, setQuotaLoading] = useState(false)
  const [quotaUserId, setQuotaUserId] = useState(null)
  const [quotaUserName, setQuotaUserName] = useState(null)
  // 统一判断后端响应是否成功（兼容 0 和 '0'）
  const ok = (res) => res && res.error && (res.error.errorCode === 0 || res.error.errorCode === '0');

  const openQuotaModal = async (record) => {
    setQuotaUser(record)
    setSelectedFeature(null)
    setQuotaAmount(1)
    setFeatureRemain(undefined)
    setQuotaModalVisible(true)

   // ① 解析该行的 user_id（优先 record.userId；缺失时通过 getAccountDetail 换取）
   let uid = record?.userId
   let uname = record?.remark
   if (!uid) {
     const accountId = record?.accountId
     if (!accountId) {
       message.error('该行缺少 accountId，无法解析 user_id')
       return
     }
     try {
       const r = await getAccountDetail({ accountId })
       // 你的 api.ts 里 getAccountDetail 用的是 GET /user/manage/account/{accountId}，返回体里应包含 userId
       // 这里兼容 errorCode=0 / '0' / code=0 三种成功写法
       const okDetail = (r?.error && (r.error.errorCode === 0 || r.error.errorCode === '0')) || r?.code === 0
       if (okDetail && r?.data?.userId) {
         uid = r.data.userId
         uname = r.date.remark
       } else {
         message.error(r?.error?.errorMsg || '未能获取 user_id')
         return
       }
     } catch {
       message.error('获取 user_id 失败')
       return
     }
   }
   setQuotaUserId(uid)
   setQuotaUserName(uname)

  // 拉取功能下拉
  try {
      const res = await getFeatureOptions()
      if (ok(res)) {
        const raw = res?.data
        const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.records) ? raw.records : [])
        setFeatureOptions(list)
        if (!list.length) {
          message.warning('没有可用的功能，请先在后台插入 evai_classify(type=1) 数据')
        } else {
          // 可选：自动选中第一个，省一步点击
          setSelectedFeature(list[0].id)
          // 自动查余量（也可以不自动，保留手动“查询余量”）
          // await refreshRemainWith(quotaUserId, list[0].id)
        }
      } else {
        message.error(res?.error?.errorMsg || '获取功能列表失败')
      }
    } catch (e) {
      message.error('获取功能列表失败')
    }
  }
  // 提供一个内部方法，便于自动查询/手动查询复用
  const refreshRemainWith = async (userId, classifyId) => {
    const res = await getFeatureRemain({ userId, classifyId })
    if (ok(res)) {
      setFeatureRemain(res.data) // 可能是 null
    } else {
      message.error(res?.error?.errorMsg || '查询余量失败')
    }
  }
  
  const refreshRemain = async () => {
    if (!quotaUserId || !selectedFeature) return
    await refreshRemainWith(quotaUserId, selectedFeature)
  }
  const onGrant = async () => {
    // if (!quotaUser?.accountId || !selectedFeature || !quotaAmount || quotaAmount <= 0) {
    if (!quotaUserId || !selectedFeature || !quotaAmount || quotaAmount <= 0) {
      return message.warning('请选择功能并输入>0的数量')
    }
    setQuotaLoading(true)
    const res = await grantFeatureQuota({
      userId: quotaUserId,
      classifyId: selectedFeature,
      addCount: quotaAmount
    })
    setQuotaLoading(false)
    if (ok(res)) {
      message.success('充值成功')
      refreshRemain()
    } else {
      message.error(res?.error?.errorMsg || '充值失败')
    }
  }
  const onSet = async () => {
    if (!quotaUserId || !selectedFeature || !quotaAmount || quotaAmount <= 0) {
      return message.warning('请选择功能并输入>=0的数量')
    }
    setQuotaLoading(true)
    const res = await setFeatureQuota({
      userId: quotaUserId,
      classifyId: selectedFeature,
      toCount: quotaAmount
    })
    setQuotaLoading(false)
    if (ok(res)) {
      message.success('设置成功')
      refreshRemain()
    } else {
      message.error(res?.error?.errorMsg || '设置失败')
    }
  }
  // ===== 计次管理 Modal 的状态 End=====

  const confirmDelete = async(record) => {
    const res = await deleteAccountList({ accountId: record.accountId })
    if (res?.error?.errorCode == 0) {
      message.success(t('削除しました'))
      getTableData({ current: 1 })
    } else {
      message.error(res?.error?.errorMsg)
      if (res?.error?.errorCode == 1001) {
        localStorage.removeItem('mangeUserInfo');
        judgeLoginStatus()
      }
    }
  }

  const getTableData = async(pagination) => {
    setSearchInfo({
      ...searchInfo,
      loading: true
    })
    const res = await getAccountList({
      ...searchInfo,
      pageNo: pagination.current || searchInfo.pageNo,
      pageSize: pagination.pageSize || searchInfo.pageSize
    })
    if (res?.error?.errorCode == 0) {
      setData(res.data?.records || [])
      setTotal(res.data?.total || 0)
    } else {
      message.error(res?.error?.errorMsg || '查询失败')
      if (res?.error?.errorCode == 1001) {
        localStorage.removeItem('mangeUserInfo');
        judgeLoginStatus()
      }
    }
    setSearchInfo({
      ...searchInfo,
      pageNo: res.data.current,
      pageSize: res.data.size,
      loading: false
    })
  }

  const manageLoginOpt = async (params) => {
    const res = await manageLogin(params);
    if (res?.error?.errorCode == '0') {
      setLoginVisibleModal(false)
      message.success('登录成功');
      localStorage.setItem('mangeUserInfo', res.data);
      getTableData({ current: 1 })
    } else {
      message.error(res?.error?.errorMsg || '登录失败');
      localStorage.setItem('mangeUserInfo', '');
    }
  }

  const judgeLoginStatus = () => {
    const userInfo = localStorage.getItem('mangeUserInfo');
    if (!userInfo) {
      setLoginVisibleModal(true)
      return
    } else {
      getTableData({ current: 1 })
    }
  }

  const handleChange = (pagination) => {
    setSearchInfo({
      ...searchInfo,
      pageNo: pagination.current,
      pageSize: pagination.pageSize
    })
    getTableData(pagination)
  };

  const addUpdateOpt = async(obj) => {
    const req = updateInfo.accountId ? updateAccount : createAccount
    const res = await req({ ...obj, accountId: updateInfo.accountId })
    if (res?.error?.errorCode == 0) {
      message.success(updateInfo.accountId ? '修改成功' : '创建成功')
      getTableData({ current: 1 })
      setAddUpdateModalVisible(false)
      setUpdateInfo({})
    } else {
      message.error(res?.error?.errorMsg)
      if (res?.error?.errorCode == 1001) {
        localStorage.removeItem('mangeUserInfo');
        judgeLoginStatus()
      }
    }
  }

  useEffect(() => {
    judgeLoginStatus()
  }, [])

  return (
    <div>
      <div className="mange-list-content">
        <div className="title">Ai渲染后台管理</div>
        <div className="search-opt">
          <div className="search-det">
            <span className="label">账户名称</span>
            <Input onChange={(e) => setSearchInfo({ ...searchInfo, accountNo: e.target.value })} placeholder="请输入账户名称" style={{ width: 200 }} />
          </div>
          <div className="search-det">
            <span className="label">公司名称</span>
            <Input onChange={(e) => setSearchInfo({ ...searchInfo, remark: e.target.value })} placeholder="请输入公司名称" style={{ width: 200 }} />
          </div>
          <div className="search-det">
            <span className="label">账号类型</span>
            <Select
              style={{ width: 200 }}
              onChange={(v) => setSearchInfo({ ...searchInfo, channelNo: v })}
              placeholder="请选择账号类型"
            >
              {[{ id: 'client', name: '客户端' }, { id: 'web', name: '网页端' }].map((v) => {
                return (
                  <Select.Option key={v.id} value={v.id}>
                    {v.name}
                  </Select.Option>
                );
              })}
            </Select>
          </div>
          <div className="search-det">
            <Button onClick={() => getTableData({ current: 1 })}>查询</Button>
          </div>
        </div>
        <div className="opts">
          <Button type="primary" onClick={() => setAddUpdateModalVisible(true)}>新建账户</Button>
        </div>
        <Table
          columns={columns.current}
          dataSource={data}
          loading={searchInfo.loading}
          rowKey={(record) => record.accountId}
          onChange={handleChange}
          pagination={{
            current: searchInfo.pageNo,
            pageSize: searchInfo.pageSize,
            total
          }}
        />
      </div>
      <LoginModal
        loginModalVisible={loginModalVisible}
        setLoginVisibleModal={setLoginVisibleModal}
        manageLoginOpt={manageLoginOpt}
      />
      {
        addUpdateModalVisible && <AddUpdateModal
          addUpdateModalVisible={addUpdateModalVisible}
          setAddUpdateModalVisible={setAddUpdateModalVisible}
          addUpdateOpt={addUpdateOpt}
          updateInfo={updateInfo}
        /> 
      }
      /* ✅ 新增：计次管理 Modal（放在 AddUpdateModal 后面，同级） */
      <Modal
        // title={`计次管理：${quotaUser?.accountNo || quotaUser?.accountId || quotaUser?.remark || ''}（user_name：${quotaUserName || '-'}）`}
        title={`计次管理：${quotaUser?.accountNo || quotaUser?.accountId || quotaUser?.remark || ''}（user_name：${quotaUserName || '-'}｜user_id：${quotaUserId || '-'}）`}
        visible={quotaModalVisible}              // 你项目 antd v4 用 visible
        width={960} 
        onCancel={() => setQuotaModalVisible(false)}
        footer={null}
        destroyOnClose
        bodyStyle={{ maxWidth: '90vw' }}  // 可选：避免超出视口
      >
        <div style={{ display: 'grid', gap: 12 }}>
          <div>
            <span style={{ marginRight: 8 }}>功能</span>
            <Select
              style={{ width: 300 }}
              placeholder="请选择功能"
              value={selectedFeature}
              onChange={(v) => { setSelectedFeature(v); setFeatureRemain(null); }}
            >
              {featureOptions.map((f) => (
                <Select.Option key={f.id} value={f.id}>
                  {f.name}
                </Select.Option>
              ))}
            </Select>
            <Button
              style={{ marginLeft: 8 }}
              onClick={refreshRemain}
              disabled={!selectedFeature}
            >
              查询余量
            </Button>
            {/* 只有查询过才展示；未配置时后端返回 null，这里会显示“未设置(不限)” */}
            {/* {featureRemain !== undefined && featureRemain !== undefined && ( */}
            {featureRemain !== undefined && (
              <span style={{ marginLeft: 12, color: '#999' }}>
                当前剩余：{featureRemain === null ? '未设置(不限)' : featureRemain}
              </span>
            )}
          </div>
          <div>
            <span style={{ marginRight: 8 }}>数量</span>
            <InputNumber min={0} value={quotaAmount} onChange={setQuotaAmount} />
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <Button type="primary" loading={quotaLoading} onClick={onGrant}>
              充值 +N
            </Button>
            <Button loading={quotaLoading} onClick={onSet}>
              直接设为 X
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
export default View
