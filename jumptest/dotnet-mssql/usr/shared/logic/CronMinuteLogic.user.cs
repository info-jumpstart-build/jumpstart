
using System;


namespace jumptest
{
   
    public interface ICronMinuteUserLogic : ICronMinuteLogic
    {
        // User-defined methods
    }

    public class CronMinuteUserLogic : CronMinuteLogic, ICronMinuteUserLogic
    {
        public CronMinuteUserLogic()
        {
           
        }
        
    }
}

