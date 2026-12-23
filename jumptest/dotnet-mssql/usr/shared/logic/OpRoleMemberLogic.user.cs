
using System;


namespace jumptest
{
   
    public interface IOpRoleMemberUserLogic : IOpRoleMemberLogic
    {
        // User-defined methods
    }

    public class OpRoleMemberUserLogic : OpRoleMemberLogic, IOpRoleMemberUserLogic
    {
        public OpRoleMemberUserLogic()
        {
           
        }
        
    }
}

