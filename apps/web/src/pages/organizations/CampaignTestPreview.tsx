import {useState} from 'react';

import type {
  CampaignProfile,
  OrganizationProfile
} from '../../features/organizations/organization-api.types';

import './campaign-test-preview.css';

export default function CampaignTestPreview({
  campaign,
  org
}:{
  campaign:CampaignProfile;
  org:OrganizationProfile;
}){

  const [open,setOpen]=useState(false);

  if(!import.meta.env.DEV){
    return null;
  }

  if(campaign.organizationId!==org.id){
    return null;
  }

  const config=campaign.contribution;

  const fundraising=
    config?.campaignType==='FUNDRAISING';

  const volunteer=
    config?.campaignType==='VOLUNTEER';

  const amount=fundraising&&
    /^[1-9][0-9]{0,17}$/.test(config.targetAmount)

      ?BigInt(config.targetAmount)
        .toLocaleString('vi-VN')+' ₫'

      :null;

  const target=fundraising

    ?amount

    :volunteer

      ?config.targetVolunteers
        .toLocaleString('vi-VN')+' người'

      :null;

  return <section className="cc-test-preview">

    <div className="cc-test-preview-heading">

      <div>

        <strong>Xem trước chiến dịch</strong>

        <small>
          Kiểm tra giao diện mà không cần gửi xét duyệt.
        </small>

      </div>

      <button
        type="button"
        className="ccw-button ccw-primary"
        aria-expanded={open}
        onClick={()=>setOpen(v=>!v)}>

        {open?'Đóng bản xem trước':'Xem trước'}

      </button>

    </div>

    {open&&

      <article className="cc-test-campaign">

        <div className="cc-test-campaign-cover">

          <span>COMMUNITY CONNECT</span>

          <small>BẢN XEM TRƯỚC</small>

        </div>

        <div className="cc-test-campaign-body">

          <span className="cc-test-label">

            Chế độ thử nghiệm

          </span>

          <h2>{campaign.title}</h2>

          <p className="cc-test-org">

            {org.name}

          </p>

          <p>

            {fundraising
              ?'Chiến dịch quyên góp'
              :volunteer
                ?'Chiến dịch tình nguyện'
                :'Chưa phân loại chiến dịch'}

          </p>

          <section className="cc-test-target">

            <small>Mục tiêu đóng góp</small>

            <strong>

              {target??'Chưa thiết lập'}

            </strong>

            <div className="cc-test-track"/>

            <small>
              Bản xem trước, chưa có số liệu đóng góp.
            </small>

          </section>

          <h3>Giới thiệu chiến dịch</h3>

          <p className="cc-test-description">

            {campaign.description}

          </p>

          {campaign.goal&&<>

            <h3>Mục đích</h3>

            <p className="cc-test-description">

              {campaign.goal}

            </p>

          </>}

          {volunteer&&config.requirements&&<>

            <h3>Yêu cầu tình nguyện viên</h3>

            <p className="cc-test-description">

              {config.requirements}

            </p>

          </>}

          <div className="cc-test-dates">

            <div>

              <small>Bắt đầu</small>

              <strong>

                {new Date(campaign.startsAt)
                  .toLocaleDateString('vi-VN')}

              </strong>

            </div>

            <div>

              <small>Kết thúc</small>

              <strong>

                {new Date(campaign.endsAt)
                  .toLocaleDateString('vi-VN')}

              </strong>

            </div>

          </div>

          <button
            type="button"
            className="ccw-button ccw-primary"
            disabled>

            {fundraising
              ?'Đóng góp'
              :volunteer
                ?'Đăng ký tình nguyện'
                :'Chưa thiết lập hình thức đóng góp'}

          </button>

          <small className="cc-test-notice">

            Chỉ xem trước nội bộ.
            Không nhận tiền hoặc đăng ký thật.

          </small>

        </div>

      </article>

    }

  </section>;

}